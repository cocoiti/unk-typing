// 遊ぶ人の目じるし（docs/spec/players.md「用語」、絵柄の決まりは presentation.md）。
// 並びの先頭が「最初の目じるし」（PLAYER-8）。保存にはこの id を書くので、公開のあとは id を変えない（公開前の変更は ADR 2026-12-12-guide-character-images）。

// 絵は src/assets/marks/<id>.webp（並びの順に ねこ・パン・でんしゃ・さかな・りんご・ひこうき・くま・おにぎり）。
export const MARK_IDS = ['cat', 'bread', 'train', 'fish', 'apple', 'airplane', 'bear', 'riceball'] as const;

export type MarkId = (typeof MARK_IDS)[number];

export const FIRST_MARK: MarkId = MARK_IDS[0];

export function isMarkId(value: unknown): value is MarkId {
  return typeof value === 'string' && (MARK_IDS as readonly string[]).includes(value);
}
