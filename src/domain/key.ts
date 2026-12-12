// キーの読み取り（docs/spec/romaji-input.md「受け付ける文字」「キーボード配列」）。
// きほんの練習（LESSON）とローマ字の判定（ROMAJI）が同じ読み取りを使う。

/** KeyboardEvent のうち、読み取りに使うところ。 */
export interface KeyInput {
  readonly key: string;
  readonly code: string;
  readonly ctrlKey: boolean;
  readonly altKey: boolean;
  readonly metaKey: boolean;
  readonly repeat: boolean;
}

export type KeyAction =
  | { readonly kind: 'char'; readonly ch: string }
  | { readonly kind: 'enter' }
  | { readonly kind: 'escape' }
  | { readonly kind: 'ignore' };

const IGNORE: KeyAction = { kind: 'ignore' };
const ENTER: KeyAction = { kind: 'enter' };
const ESCAPE: KeyAction = { kind: 'escape' };

/** ブラウザが押したキーの文字を返さないときの key の値。 */
const NO_CHARACTER_KEYS: ReadonlySet<string> = new Set(['Process', 'Unidentified', 'Dead']);

/** キーの位置（code）から決める文字と操作。日本語入力がオンのときだけ使う。 */
const BY_CODE: ReadonlyMap<string, KeyAction> = new Map<string, KeyAction>([
  ...Array.from('abcdefghijklmnopqrstuvwxyz', (ch): [string, KeyAction] => [`Key${ch.toUpperCase()}`, { kind: 'char', ch }]),
  ['Minus', { kind: 'char', ch: '-' }],
  ['Semicolon', { kind: 'char', ch: ';' }],
  ['Space', { kind: 'char', ch: ' ' }],
  ['Enter', ENTER],
  ['NumpadEnter', ENTER],
  ['Escape', ESCAPE],
]);

function isPrintableAscii(key: string): boolean {
  return /^[\x20-\x7e]$/.test(key);
}

/** 押したキーを、文字のキー・Enter・Esc・数えないキーのどれかに分ける。英字は小文字にそろえる。 */
export function classifyKey(input: KeyInput): KeyAction {
  if (input.ctrlKey || input.altKey || input.metaKey || input.repeat) return IGNORE;
  if (input.key === 'Enter') return ENTER;
  if (input.key === 'Escape') return ESCAPE;
  if (isPrintableAscii(input.key)) return { kind: 'char', ch: input.key.toLowerCase() };
  if (NO_CHARACTER_KEYS.has(input.key) || Array.from(input.key).length === 1) {
    return BY_CODE.get(input.code) ?? IGNORE;
  }
  return IGNORE;
}
