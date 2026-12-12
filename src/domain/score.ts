// 正確さ・速さ・得点の計算（docs/spec/game.md「ゲームの終わりと結果」）。正確さはきほんの練習もゲームも使う。

/** 正確さ（%）: 打ったキーの数 ÷（打ったキーの数 + ミスの数）× 100 の小数点以下を切り捨てた値。どちらも 0 なら 0。 */
export function accuracyOf(typed: number, misses: number): number {
  const total = typed + misses;
  return total > 0 ? Math.floor((typed * 100) / total) : 0;
}

/** 時間の最小（1 秒）。1 秒に満たないときは 1 秒とする。 */
export const MIN_ELAPSED_MS = 1000;

const MS_PER_MINUTE = 60_000;

/**
 * 速さ（キー/分）: 正しく打ったキーの数 ÷ 時間（分）の小数点以下を切り捨てた値。
 * 時間（ミリ秒）が 1 秒に満たない・負・数でないときは 1 秒として計算する。
 */
export function speedOf(correct: number, elapsedMs: number): number {
  const ms = Number.isFinite(elapsedMs) ? Math.max(elapsedMs, MIN_ELAPSED_MS) : MIN_ELAPSED_MS;
  return Math.floor((correct * MS_PER_MINUTE) / ms);
}

/** 得点: 速さ × 正確さ ÷ 100 の小数点以下を切り捨てた値。 */
export function scoreOf(speed: number, accuracy: number): number {
  return Math.floor((speed * accuracy) / 100);
}
