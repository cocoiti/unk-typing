// ローマ字の判定（docs/spec/romaji-input.md）。
// 状態を受け取り、新しい状態を返す純粋な関数だけでできている。キーの読み取りは key.ts の classifyKey が行う。
import {
  HATSUON_NEEDS_NN_BEFORE,
  HATSUON_ROMAJI,
  PAIR_ROMAJI,
  SINGLE_ROMAJI,
  SOKUON_NO_DOUBLE_BEFORE,
  SOKUON_ROMAJI,
} from '../data/romaji-table';

/** お題の 1 つの位置から打てる打ち方の 1 つ。length はその打ち方で進むひらがなの数。 */
interface Way {
  readonly romaji: string;
  readonly length: number;
}

export interface JudgeState {
  /** お題のひらがな（1 文字ずつ）。 */
  readonly kana: readonly string[];
  /** 打ち終えたひらがなの数。 */
  readonly pos: number;
  /** pos から打ちはじめて、まだまとまりを打ち終えていない文字。 */
  readonly pending: string;
  /** 打ち終えたまとまりごとの、実際に打った文字。 */
  readonly typed: readonly string[];
  readonly misses: number;
}

export type PressResult = 'correct' | 'miss';

export interface GuidePart {
  readonly text: string;
  /** 打てたところなら true、まだのところなら false。 */
  readonly done: boolean;
}

function single(romaji: readonly string[]): Way[] {
  return romaji.map((r) => ({ romaji: r, length: 1 }));
}

/** 「っ」「ん」以外の、i から始まるまとまりの打ち方。小さい字をふくむまとまりを先に、分けた打ち方をあとに並べる。 */
function unitWays(kana: readonly string[], i: number): Way[] {
  const pair = PAIR_ROMAJI[(kana[i] ?? '') + (kana[i + 1] ?? '')] ?? [];
  return [...pair.map((r) => ({ romaji: r, length: 2 })), ...single(SINGLE_ROMAJI[kana[i] ?? ''] ?? [])];
}

/** 「っ」で重ねられる子音（n と、小さい字を打つ l・x をのぞく）。 */
function isDoublable(ch: string): boolean {
  return /^[bcdfghjkmpqrstvwyz]$/.test(ch);
}

/** お題の i の位置から打てる打ち方。先頭がガイドに出す打ち方。 */
function waysAt(kana: readonly string[], i: number): Way[] {
  const here = kana[i];
  const next = kana[i + 1];
  if (here === 'っ') {
    const doubled =
      next === undefined || SOKUON_NO_DOUBLE_BEFORE.has(next)
        ? []
        : unitWays(kana, i + 1)
            .filter((way) => isDoublable(way.romaji.charAt(0)))
            .map((way) => ({ romaji: way.romaji.charAt(0) + way.romaji, length: way.length + 1 }));
    return [...doubled, ...single(SOKUON_ROMAJI)];
  }
  if (here === 'ん') {
    const one = next === undefined || HATSUON_NEEDS_NN_BEFORE.has(next) ? [] : ['n'];
    return single([...HATSUON_ROMAJI, ...one]);
  }
  return unitWays(kana, i);
}

/**
 * お題にできる並びか。空の並び、ひらがなと「ー」以外の字、「ゐ」「ゑ」「ゔ」「ぅ」「ゎ」、
 * 決まった位置にない小さい字（「てぃ」「でゅ」、先頭の「ゃ」など）をふくむとき false。
 * 濁点を別の字に分けた形（NFD）は、ひらがな以外の字をふくむものとあつかう。
 */
export function isTypable(prompt: string): boolean {
  const kana = Array.from(prompt);
  if (kana.length === 0) return false;
  return kana.every((ch, i) => {
    if (ch === 'っ' || ch === 'ん') return true;
    if (/^[ぁぃぇぉゃゅょ]$/.test(ch)) return Object.hasOwn(PAIR_ROMAJI, (kana[i - 1] ?? '') + ch);
    return Object.hasOwn(SINGLE_ROMAJI, ch);
  });
}

/** お題の判定を始める。isTypable が false のお題は呼ぶ側の誤りなので例外を投げる。 */
export function startJudge(prompt: string): JudgeState {
  if (!isTypable(prompt)) {
    throw new Error(`お題にできない並び: ${JSON.stringify(prompt)}`);
  }
  return { kana: Array.from(prompt), pos: 0, pending: '', typed: [], misses: 0 };
}

export function isDone(state: JudgeState): boolean {
  return state.pos === state.kana.length && state.pending === '';
}

export function missCount(state: JudgeState): number {
  return state.misses;
}

function commit(state: JudgeState, way: Way): JudgeState {
  return { ...state, pos: state.pos + way.length, pending: '', typed: [...state.typed, way.romaji] };
}

/** ch が正しいキーなら進めた状態を、ミスなら undefined を返す。 */
function advance(state: JudgeState, ch: string): JudgeState | undefined {
  const ways = waysAt(state.kana, state.pos);
  const typing = state.pending + ch;
  if (ways.some((way) => way.romaji.startsWith(typing))) {
    const exact = ways.find((way) => way.romaji === typing);
    const longer = ways.some((way) => way.romaji.length > typing.length && way.romaji.startsWith(typing));
    // 「ん」の n のように、打ち終えた打ち方より長い打ち方がまだあるときは、次のキーで決める。
    return exact && !longer ? commit(state, exact) : { ...state, pending: typing };
  }
  // 打ち終えていたまとまり（「ん」の n）を決めて、ch を次のまとまりの最初の文字として見る。
  const finished = state.pending === '' ? undefined : ways.find((way) => way.romaji === state.pending);
  if (!finished) return undefined;
  const next = commit(state, finished);
  return isDone(next) ? undefined : advance(next, ch);
}

/**
 * 文字のキーを 1 つ打つ。ch は classifyKey が返す 1 文字（英字は小文字）。
 * ミスのときは位置を変えず、ミスの数を 1 つ増やす。打ち終えたお題に打つのは呼ぶ側の誤りなので例外を投げる。
 */
export function press(state: JudgeState, ch: string): { state: JudgeState; result: PressResult } {
  if (ch.length !== 1) {
    throw new Error(`1 文字ではないキー: ${JSON.stringify(ch)}`);
  }
  if (isDone(state)) {
    throw new Error('お題はもう打ち終えている');
  }
  const next = advance(state, ch);
  return next
    ? { state: next, result: 'correct' }
    : { state: { ...state, misses: state.misses + 1 }, result: 'miss' };
}

/**
 * ガイドに出す打ち方。打てたところは実際に打った文字、まだのところは、打っている打ち方に合うもののうち表で最初のもの。
 * 打ち終えたまとまりごと（打っている途中のまとまりは、打てたところとまだのところ）に分けて返す。
 */
export function guide(state: JudgeState): GuidePart[] {
  const parts: GuidePart[] = state.typed.map((text) => ({ text, done: true }));
  let i = state.pos;
  if (state.pending !== '') {
    const way = waysAt(state.kana, i).find((w) => w.romaji.startsWith(state.pending));
    if (!way) throw new Error('打っている途中の文字に合う打ち方がない');
    parts.push({ text: state.pending, done: true }, { text: way.romaji.slice(state.pending.length), done: false });
    i += way.length;
  }
  while (i < state.kana.length) {
    const way = waysAt(state.kana, i)[0];
    if (!way) throw new Error(`打ち方がないひらがな: ${state.kana[i] ?? ''}`);
    parts.push({ text: way.romaji, done: false });
    i += way.length;
  }
  return parts;
}
