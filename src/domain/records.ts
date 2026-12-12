// 記録の入れかえ・じこベスト・メダルの決まり（docs/spec/records.md）。
// 状態を受け取り、新しい状態を返す純粋な関数だけでできている。保存は src/storage/records.ts が行う。

/** 記録をまとめる単位。きほんの練習のレッスン 9 つ（lessons.md）と、ゲームのステージ 7 つ（game.md）。 */
export const LESSON_STAGE_IDS = ['lesson-1', 'lesson-2', 'lesson-3', 'lesson-4', 'lesson-5', 'lesson-6', 'lesson-7', 'lesson-8', 'lesson-9'] as const;
export const GAME_STAGE_IDS = ['game-1', 'game-2', 'game-3', 'game-4', 'game-5', 'game-6', 'game-7'] as const;

export type LessonStageId = (typeof LESSON_STAGE_IDS)[number];
export type GameStageId = (typeof GAME_STAGE_IDS)[number];
export type StageId = LessonStageId | GameStageId;

export function isLessonStageId(value: unknown): value is LessonStageId {
  return typeof value === 'string' && (LESSON_STAGE_IDS as readonly string[]).includes(value);
}

export function isGameStageId(value: unknown): value is GameStageId {
  return typeof value === 'string' && (GAME_STAGE_IDS as readonly string[]).includes(value);
}

/** ゲームのステージの結果。数字はどれも 0 以上の整数で、正確さは %（0〜100）。playedAt は ISO 8601 の日時。 */
export interface GameResult {
  readonly score: number;
  readonly accuracy: number;
  readonly speed: number;
  readonly playedAt: string;
}

/** きほんの練習のレッスンの結果。得点と速さはない。 */
export interface LessonResult {
  readonly accuracy: number;
  readonly playedAt: string;
}

export type StageResult = GameResult | LessonResult;

export type Medal = 'bronze' | 'silver' | 'gold';

const MEDAL_RANK: Readonly<Record<Medal, number>> = { bronze: 1, silver: 2, gold: 3 };

export const RECENT_LIMIT = 10;

export interface StageRecord<R extends StageResult = StageResult> {
  /** 新しいほうから RECENT_LIMIT 回分。古い順（左から右に並べる順）。 */
  readonly recent: readonly R[];
  readonly best: R;
  /** それまでにとったいちばん上のメダル。 */
  readonly medal: Medal;
}

export interface AddOutcome<R extends StageResult = StageResult> {
  readonly record: StageRecord<R>;
  /** そのステージの前回の記録。初めての記録なら null。 */
  readonly previous: R | null;
  /** そのステージの初めての記録（「はじめての きろく」）。 */
  readonly firstRecord: boolean;
  /** じこベストを入れかえた（「じこベスト こうしん」）。初めての記録では false。 */
  readonly bestUpdated: boolean;
  /** メダルが初めてついた、または上がった。 */
  readonly medalUp: boolean;
}

/** 1 回のプレイの正確さで決まるメダル。 */
export function medalFor(accuracy: number): Medal {
  if (accuracy >= 100) return 'gold';
  if (accuracy >= 90) return 'silver';
  return 'bronze';
}

export const MEDALS: readonly Medal[] = ['bronze', 'silver', 'gold'];

/** どう・ぎん・きんそれぞれの数。ステージごとのいちばん上のメダル（StageRecord.medal）で数える。 */
export function medalCounts(records: Iterable<StageRecord | undefined>): Record<Medal, number> {
  const counts: Record<Medal, number> = { bronze: 0, silver: 0, gold: 0 };
  for (const record of records) {
    if (record) counts[record.medal] += 1;
  }
  return counts;
}

export function higherMedal(a: Medal, b: Medal): Medal {
  return MEDAL_RANK[b] > MEDAL_RANK[a] ? b : a;
}

/** じこベストを決める数字。ゲームのステージは得点、きほんの練習のレッスンは正確さ。 */
export function compareValue(result: StageResult): number {
  return 'score' in result ? result.score : result.accuracy;
}

/** 最後まで終えたプレイの結果を、そのステージの記録に足す。 */
export function addResult<R extends StageResult>(current: StageRecord<R> | undefined, result: R): AddOutcome<R> {
  const earned = medalFor(result.accuracy);
  if (!current) {
    return {
      record: { recent: [result], best: result, medal: earned },
      previous: null,
      firstRecord: true,
      bestUpdated: false,
      medalUp: true,
    };
  }
  const bestUpdated = compareValue(result) > compareValue(current.best);
  const medal = higherMedal(current.medal, earned);
  return {
    record: {
      recent: [...current.recent, result].slice(-RECENT_LIMIT),
      best: bestUpdated ? result : current.best,
      medal,
    },
    previous: current.recent[current.recent.length - 1] ?? null,
    firstRecord: false,
    bestUpdated,
    medalUp: medal !== current.medal,
  };
}
