// ゲームのステージ（docs/spec/game.md「ステージの一覧」の表の番号・名前・1 回に出す数）と、ステージごとのことばの集まり。
import type { GameStageId } from '../domain/records';
import { WORDS as STAGE_1_WORDS } from './words/stage-1';
import { WORDS as STAGE_2_WORDS } from './words/stage-2';
import { WORDS as STAGE_3_WORDS } from './words/stage-3';
import { WORDS as STAGE_4_WORDS } from './words/stage-4';
import { WORDS as STAGE_5_WORDS } from './words/stage-5';
import { WORDS as STAGE_6_WORDS } from './words/stage-6';
import { WORDS as STAGE_7_WORDS } from './words/stage-7';

export const GAME_STAGE_NUMBERS = [1, 2, 3, 4, 5, 6, 7] as const;
export type GameStageNumber = (typeof GAME_STAGE_NUMBERS)[number];

export interface GameStage {
  readonly number: GameStageNumber;
  readonly stageId: GameStageId;
  readonly name: string;
  /** 1 回のゲームで出すことばの数。 */
  readonly count: number;
  /** ことばの集まり（ステージ 1 は 46 文字）。1 回のゲームのことばはここからだけ選ぶ。 */
  readonly words: readonly string[];
}

/** ゲームの 7 つのステージ（番号の順）。 */
export const GAME_STAGES: readonly GameStage[] = [
  { number: 1, stageId: 'game-1', name: 'ひらがな 1 もじ', count: 20, words: STAGE_1_WORDS },
  { number: 2, stageId: 'game-2', name: 'みじかい ことば', count: 10, words: STAGE_2_WORDS },
  { number: 3, stageId: 'game-3', name: 'ことば', count: 10, words: STAGE_3_WORDS },
  { number: 4, stageId: 'game-4', name: 'にごる おと', count: 10, words: STAGE_4_WORDS },
  { number: 5, stageId: 'game-5', name: 'ちいさい ゃ・ゅ・ょ', count: 10, words: STAGE_5_WORDS },
  { number: 6, stageId: 'game-6', name: 'っ と ー', count: 10, words: STAGE_6_WORDS },
  { number: 7, stageId: 'game-7', name: 'ぜんぶ まぜ', count: 10, words: STAGE_7_WORDS },
];

export function gameStageOf(number: GameStageNumber): GameStage {
  const stage = GAME_STAGES[number - 1];
  if (!stage) throw new Error(`ステージ ${String(number)} がない`);
  return stage;
}

/** 次の番号のステージ。最後のステージなら null。 */
export function nextGameStageNumber(number: GameStageNumber): GameStageNumber | null {
  return GAME_STAGE_NUMBERS.find((n) => n === number + 1) ?? null;
}
