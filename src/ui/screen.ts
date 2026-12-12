// 今出している画面。画面の切り替えはこの値で持つ（URL は 1 つ。docs/adr/2026-12-12-tech-stack.md）。
// 画面を足すときは、ここに 1 つ足し、App の switch で出し分ける。
import type { LessonNumber } from '../data/lessons';
import type { GameStageNumber } from '../data/stages';
import type { GameResultSummary } from '../domain/game';
import type { LessonResultSummary } from '../domain/lesson';
import type { AddOutcome, GameResult, LessonResult } from '../domain/records';

export type Screen =
  /** 遊ぶ人をつくる画面。 */
  | { readonly name: 'create' }
  /** えらぶ画面。 */
  | { readonly name: 'select' }
  /** 遊ぶ人のニックネーム・目じるしを変える画面。 */
  | { readonly name: 'edit'; readonly playerId: number }
  /** 遊ぶ人を消す確認。 */
  | { readonly name: 'remove'; readonly playerId: number }
  /** ホーム画面。playerId は今の遊ぶ人。 */
  | { readonly name: 'home'; readonly playerId: number }
  /** きほんの練習のレッスンの一覧。 */
  | { readonly name: 'lessons'; readonly playerId: number }
  /** きほんの練習のレッスン（じゅんびの画面から最後のお題のキーまで）。 */
  | { readonly name: 'lesson'; readonly playerId: number; readonly lesson: LessonNumber }
  /** きほんの練習のレッスンの結果の画面。saved が false なら記録をこの端末に残せなかった。 */
  | {
      readonly name: 'lessonResult';
      readonly playerId: number;
      readonly lesson: LessonNumber;
      readonly summary: LessonResultSummary;
      /** 保存した記録の入れかえの結果（前回・じこベスト・メダル）。記録の表示に使う。 */
      readonly outcome: AddOutcome<LessonResult>;
      readonly saved: boolean;
    }
  /** ゲームのステージの一覧。 */
  | { readonly name: 'games'; readonly playerId: number }
  /** ゲーム（じゅんびの画面から最後のことばまで）。 */
  | { readonly name: 'game'; readonly playerId: number; readonly stage: GameStageNumber }
  /** ゲームの結果の画面。saved が false なら記録をこの端末に残せなかった。 */
  | {
      readonly name: 'gameResult';
      readonly playerId: number;
      readonly stage: GameStageNumber;
      readonly summary: GameResultSummary;
      /** 保存した記録の入れかえの結果（前回・じこベスト・メダル）。記録の表示に使う。 */
      readonly outcome: AddOutcome<GameResult>;
      readonly saved: boolean;
    }
  /** 「きろく」の画面。 */
  | { readonly name: 'records'; readonly playerId: number };
