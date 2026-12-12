// 出題に使う乱数の助け。きほんの練習もゲームも使う。乱数は引数で受け、テストで差しかえられるようにする。

/** 0 以上 1 未満の数を返す乱数（Math.random と同じ形）。 */
export type Random = () => number;

/** 0 以上 size 未満の整数。乱数が範囲の外（1 以上・負・NaN）でも範囲に収める。 */
export function pick(random: Random, size: number): number {
  const r = random();
  const index = Number.isFinite(r) ? Math.floor(r * size) : 0;
  return Math.min(Math.max(index, 0), size - 1);
}

/** items を並べかえた新しい配列（Fisher–Yates）。items は変えない。 */
export function shuffle<T>(items: readonly T[], random: Random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = pick(random, i + 1);
    [result[i], result[j]] = [result[j] as T, result[i] as T];
  }
  return result;
}
