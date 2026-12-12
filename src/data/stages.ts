// ゲームのステージ（docs/spec/game.md「ステージの一覧」の表の番号と名前）。出すことばの集まりはゲームの Issue が足す。
import type { GameStageId } from '../domain/records';

export const GAME_STAGE_NUMBERS = [1, 2, 3, 4, 5, 6, 7] as const;
export type GameStageNumber = (typeof GAME_STAGE_NUMBERS)[number];

export interface GameStage {
  readonly number: GameStageNumber;
  readonly stageId: GameStageId;
  readonly name: string;
}

/** ゲームの 7 つのステージ（番号の順）。 */
export const GAME_STAGES: readonly GameStage[] = [
  { number: 1, stageId: 'game-1', name: 'ひらがな 1 もじ' },
  { number: 2, stageId: 'game-2', name: 'みじかい ことば' },
  { number: 3, stageId: 'game-3', name: 'ことば' },
  { number: 4, stageId: 'game-4', name: 'にごる おと' },
  { number: 5, stageId: 'game-5', name: 'ちいさい ゃ・ゅ・ょ' },
  { number: 6, stageId: 'game-6', name: 'っ と ー' },
  { number: 7, stageId: 'game-7', name: 'ぜんぶ まぜ' },
];
