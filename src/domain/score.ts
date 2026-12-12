// 正確さの計算。きほんの練習もゲームも使う。

/** 正確さ（%）: 打ったキーの数 ÷（打ったキーの数 + ミスの数）× 100 の小数点以下を切り捨てた値。どちらも 0 なら 0。 */
export function accuracyOf(typed: number, misses: number): number {
  const total = typed + misses;
  return total > 0 ? Math.floor((typed * 100) / total) : 0;
}
