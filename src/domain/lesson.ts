// きほんの練習のレッスンの進み方（docs/spec/lessons.md「レッスンの始まり」「お題のキーを打つ」「出題」「レッスンの終わり」）。
// 状態を受け取り、新しい状態を返す純粋な関数だけでできている。キーの読み取りは key.ts の classifyKey が行う。
import type { KeyAction } from './key';

/** 0 以上 1 未満の数を返す乱数（Math.random と同じ形）。 */
export type Random = () => number;

/** 出題のもとになるレッスンの決まり。 */
export interface LessonPlan {
  /** 対象キー（重ならない）。 */
  readonly keys: readonly string[];
  /** 1 回のレッスンで打つキーの数。 */
  readonly length: number;
}

/** 0 以上 size 未満の整数。乱数が範囲の外（1 以上・負・NaN）でも範囲に収める。 */
function pick(random: Random, size: number): number {
  const r = random();
  const index = Number.isFinite(r) ? Math.floor(r * size) : 0;
  return Math.min(Math.max(index, 0), size - 1);
}

function shuffle<T>(items: readonly T[], random: Random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = pick(random, i + 1);
    [result[i], result[j]] = [result[j] as T, result[i] as T];
  }
  return result;
}

/** 対象キーごとの出る回数。どれも 1 回以上で、差は 1 回まで。多く出るキーは乱数で選ぶ。 */
function countsFor(plan: LessonPlan, random: Random): Map<string, number> {
  const base = Math.floor(plan.length / plan.keys.length);
  const extra = new Set(shuffle(plan.keys, random).slice(0, plan.length % plan.keys.length));
  return new Map(plan.keys.map((key) => [key, base + (extra.has(key) ? 1 : 0)]));
}

/** 残りの回数 counts を、直前のキー prev と同じキーから始めず、同じキーを続けずに並べられるか。 */
function canArrange(counts: ReadonlyMap<string, number>, prev: string | null): boolean {
  let total = 0;
  for (const count of counts.values()) total += count;
  for (const [key, count] of counts) {
    if (count > (key === prev ? Math.floor(total / 2) : Math.ceil(total / 2))) return false;
  }
  return true;
}

/**
 * 1 回のレッスンのお題のキーの並び。対象キーだけから plan.length 個出し、対象キーはどれも 1 回以上出る。
 * 対象キーが 3 つ以上なら、同じキーが続けて出ない。
 */
export function makeLessonKeys(plan: LessonPlan, random: Random): string[] {
  const { keys, length } = plan;
  if (keys.length === 0 || new Set(keys).size !== keys.length) throw new Error('対象キーは 1 つ以上で、重ならないこと');
  if (!Number.isSafeInteger(length) || length < keys.length) throw new Error('打つキーの数は対象キーの数以上の整数であること');

  const counts = countsFor(plan, random);
  if (keys.length < 3) return shuffle(Array.from(counts, ([key, count]) => Array<string>(count).fill(key)).flat(), random);

  const result: string[] = [];
  let prev: string | null = null;
  for (let i = 0; i < length; i++) {
    const candidates = keys.filter((key) => {
      const count = counts.get(key) ?? 0;
      if (count === 0 || key === prev) return false;
      const rest = new Map(counts).set(key, count - 1);
      return canArrange(rest, key);
    });
    // 最初の回数の配り方なら、並べられる候補はいつも 1 つ以上ある。
    const key = candidates[pick(random, candidates.length)] as string;
    counts.set(key, (counts.get(key) ?? 0) - 1);
    result.push(key);
    prev = key;
  }
  return result;
}

export type LessonState =
  /** じゅんびの画面。スペースキーで始まる。 */
  | { readonly phase: 'ready'; readonly keys: readonly string[] }
  /** お題のキーを打っている。index は今のお題のキーの位置（0 から）。wrongKey は直前にまちがえて押したキー。 */
  | {
      readonly phase: 'typing';
      readonly keys: readonly string[];
      readonly index: number;
      readonly misses: number;
      readonly wrongKey: string | null;
    }
  /** 最後のお題のキーまで打った。 */
  | { readonly phase: 'done'; readonly keys: readonly string[]; readonly misses: number };

export function startLesson(keys: readonly string[]): LessonState {
  if (keys.length === 0) throw new Error('お題のキーが 1 つもない');
  return { phase: 'ready', keys };
}

/**
 * キーを 1 つ押したあとの状態。action は classifyKey の結果。Esc はここでは扱わない（画面がレッスンの一覧へもどす）。
 * 何も変わらないときは同じ state を返す。
 */
export function pressLessonKey(state: LessonState, action: KeyAction): LessonState {
  if (action.kind !== 'char') return state;
  switch (state.phase) {
    case 'ready':
      return action.ch === ' ' ? { phase: 'typing', keys: state.keys, index: 0, misses: 0, wrongKey: null } : state;
    case 'typing': {
      if (action.ch !== state.keys[state.index]) return { ...state, misses: state.misses + 1, wrongKey: action.ch };
      const index = state.index + 1;
      if (index >= state.keys.length) return { phase: 'done', keys: state.keys, misses: state.misses };
      return { ...state, index, wrongKey: null };
    }
    case 'done':
      return state;
  }
}

export interface LessonResultSummary {
  /** 打ったキーの数。 */
  readonly typed: number;
  readonly misses: number;
  /** 正確さ（%）。 */
  readonly accuracy: number;
}

/** 正確さ（%）: 打ったキーの数 ÷（打ったキーの数 + ミスの数）× 100 の小数点以下を切り捨てた値。どちらも 0 なら 0。 */
export function accuracyOf(typed: number, misses: number): number {
  const total = typed + misses;
  return total > 0 ? Math.floor((typed * 100) / total) : 0;
}

/** 最後まで打ったレッスンの結果。 */
export function summarizeLesson(state: Extract<LessonState, { phase: 'done' }>): LessonResultSummary {
  const typed = state.keys.length;
  return { typed, misses: state.misses, accuracy: accuracyOf(typed, state.misses) };
}
