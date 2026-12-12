// えらぶ画面の矢印キーでの移動（docs/spec/players.md「遊ぶ人をえらぶ」）。

const STEP: ReadonlyMap<string, number> = new Map([
  ['ArrowDown', 1],
  ['ArrowRight', 1],
  ['ArrowUp', -1],
  ['ArrowLeft', -1],
]);

/** 矢印キー key を押したあとの選択の位置。矢印キーでなければ null。はしでは止まる。 */
export function moveIndex(key: string, current: number, length: number): number | null {
  const step = STEP.get(key);
  if (step === undefined || length <= 0) return null;
  return Math.min(Math.max(current + step, 0), length - 1);
}
