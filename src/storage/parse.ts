// 保存から読んだ値の形を確かめる道具。

/** JSON の {} の形（配列・null ではないオブジェクト）か。 */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** JSON として読む。読めなければ undefined。 */
export function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return undefined;
  }
}
