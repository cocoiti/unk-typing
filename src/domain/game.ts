// ことばのゲームの進み方（docs/spec/game.md「ゲームの始まり」「ことばを打つ」「出題」「ゲームの終わりと結果」）。
// 状態を受け取り、新しい状態を返す純粋な関数だけでできている。キーの読み取りは key.ts の classifyKey、
// ことばの判定は romaji.ts が行う。時刻（ミリ秒）は呼ぶ側が渡す。
import type { KeyAction } from './key';
import { type Random, shuffle } from './random';
import { isDone, type JudgeState, press, type PressResult, startJudge } from './romaji';
import { accuracyOf, scoreOf, speedOf } from './score';

/**
 * 1 回のゲームのことば。pool から重ならないように count 個を、毎回ちがう順に選ぶ。
 * pool に同じことばがある・pool が count より少ない・count が 1 以上の整数でないときは、データの誤りなので例外を投げる。
 */
export function pickWords(pool: readonly string[], count: number, random: Random): string[] {
  if (!Number.isSafeInteger(count) || count < 1) throw new Error(`出す数は 1 以上の整数であること: ${String(count)}`);
  if (new Set(pool).size !== pool.length) throw new Error('ことばの集まりに同じことばがある');
  if (pool.length < count) throw new Error(`ことばの集まりが ${String(count)} より少ない: ${String(pool.length)}`);
  return shuffle(pool, random).slice(0, count);
}

export type GameState =
  /** じゅんびの画面。スペースキーで始まる。 */
  | { readonly phase: 'ready'; readonly words: readonly string[] }
  /**
   * ことばを打っている。index は今のことばの位置（0 から）、judge は今のことばの判定。
   * correct・misses はゲーム全体の正しく打ったキーの数とミスの数。startedAt は 1 つめのことばが出た時刻。
   * lastPress は直前に打ったキーが合っていたか（まだ打っていなければ null）。
   */
  | {
      readonly phase: 'typing';
      readonly words: readonly string[];
      readonly index: number;
      readonly judge: JudgeState;
      readonly correct: number;
      readonly misses: number;
      readonly startedAt: number;
      readonly lastPress: PressResult | null;
    }
  /** 最後のことばを打ち終えた。elapsedMs は 1 つめのことばが出てから打ち終えるまでの時間。 */
  | {
      readonly phase: 'done';
      readonly words: readonly string[];
      readonly correct: number;
      readonly misses: number;
      readonly elapsedMs: number;
    };

/** じゅんびの画面の状態。ことばがない・お題にできないことばがあるときは例外を投げる（データの誤り）。 */
export function startGame(words: readonly string[]): GameState {
  if (words.length === 0) throw new Error('ことばが 1 つもない');
  // 打ちはじめてから落ちないよう、ここで全部のことばを確かめる。
  for (const word of words) startJudge(word);
  return { phase: 'ready', words };
}

/**
 * キーを 1 つ押したあとの状態。action は classifyKey の結果、now は押した時刻（ミリ秒）。
 * Esc はここでは扱わない（画面がステージの一覧へもどす）。何も変わらないときは同じ state を返す。
 */
export function pressGameKey(state: GameState, action: KeyAction, now: number): GameState {
  if (action.kind !== 'char') return state;
  switch (state.phase) {
    case 'ready': {
      if (action.ch !== ' ') return state;
      return { phase: 'typing', words: state.words, index: 0, judge: startJudge(state.words[0] ?? ''), correct: 0, misses: 0, startedAt: now, lastPress: null };
    }
    case 'typing': {
      const { state: judge, result } = press(state.judge, action.ch);
      if (result === 'miss') return { ...state, judge, misses: state.misses + 1, lastPress: 'miss' };
      const correct = state.correct + 1;
      if (!isDone(judge)) return { ...state, judge, correct, lastPress: 'correct' };
      const index = state.index + 1;
      const next = state.words[index];
      if (next === undefined) {
        return { phase: 'done', words: state.words, correct, misses: state.misses, elapsedMs: now - state.startedAt };
      }
      return { ...state, index, judge: startJudge(next), correct, lastPress: 'correct' };
    }
    case 'done':
      return state;
  }
}

export interface GameResultSummary {
  /** 得点。 */
  readonly score: number;
  /** 正確さ（%）。 */
  readonly accuracy: number;
  /** 速さ（キー/分）。 */
  readonly speed: number;
  readonly misses: number;
}

/** 最後まで打ったゲームの結果。 */
export function summarizeGame(state: Extract<GameState, { phase: 'done' }>): GameResultSummary {
  const accuracy = accuracyOf(state.correct, state.misses);
  const speed = speedOf(state.correct, state.elapsedMs);
  return { score: scoreOf(speed, accuracy), accuracy, speed, misses: state.misses };
}
