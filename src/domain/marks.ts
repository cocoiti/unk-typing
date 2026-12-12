// 遊ぶ人の目じるし（docs/spec/players.md「用語」、絵柄の決まりは presentation.md）。
// 並びの先頭が「最初の目じるし」（PLAYER-8）。保存にはこの id を書くので、id は変えない。

export const MARK_IDS = ['cat', 'rabbit', 'fish', 'apple', 'riceball', 'rocket', 'car', 'chick'] as const;

export type MarkId = (typeof MARK_IDS)[number];

export const FIRST_MARK: MarkId = MARK_IDS[0];

export function isMarkId(value: unknown): value is MarkId {
  return typeof value === 'string' && (MARK_IDS as readonly string[]).includes(value);
}
