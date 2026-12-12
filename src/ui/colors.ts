// 画面の色（docs/spec/presentation.md「世界観とノリ」「動きと見やすさ」）。色の値はこのファイルにだけ書く。
// 起動時に applyColors で CSS のカスタムプロパティ（--color-<名前>）へ入れ、app.css は var(--color-<名前>) だけを使う。
// CSP の style-src 'self' に反しないよう、style 属性の文字列ではなく style.setProperty で入れる。

export const COLORS = {
  /** 文字・太い線。 */
  ink: '#2b2118',
  /** 画面の地。案内役と目じるしの絵の地と同じクリーム色。 */
  paper: '#fff4d6',
  /** ボタン・カード・吹き出しの地。 */
  surface: '#ffffff',
  /** 目立たせるボタン・選んだもの。 */
  accent: '#ffc83d',
  /** 消すボタンの地・注意の文字。 */
  danger: '#b3261e',
  /** 消すボタンの文字・合っている／まちがいの記号の文字。 */
  onStrong: '#ffffff',
  /** 選択の位置の枠・打ち終えたローマ字。 */
  focus: '#1557b0',
  /** まだ打っていないローマ字。 */
  muted: '#5c5247',
  /** 合っていた（緑）。 */
  correct: '#1b7a3a',
  /** まちがい（だいだい）。 */
  miss: '#b34700',
  /** キーボードの絵のホームポジションのキー。 */
  keyHome: '#ffe9a8',
  /** キーボードの絵のまちがえたキー。 */
  keyWrong: '#ffe0cc',
  /** 手の絵の地。 */
  skin: '#ffe0c2',
  /** メダル（どう・ぎん・きん）の地。 */
  bronze: '#e0a06a',
  silver: '#d3d7de',
  gold: '#ffd34d',
} as const;

export type ColorName = keyof typeof COLORS;

/**
 * 文字の色と、その下の地の色の組。画面で文字を置く組をすべて並べる（LOOK-21 で 4.5:1 以上を確かめる）。
 * 新しく文字と地の組を使うときは、ここに足す。
 */
export const TEXT_PAIRS: readonly (readonly [text: ColorName, background: ColorName])[] = [
  ['ink', 'paper'],
  ['ink', 'surface'],
  ['ink', 'accent'],
  ['ink', 'keyHome'],
  ['ink', 'keyWrong'],
  ['ink', 'skin'],
  ['ink', 'bronze'],
  ['ink', 'silver'],
  ['ink', 'gold'],
  ['danger', 'paper'],
  ['danger', 'surface'],
  ['onStrong', 'danger'],
  ['onStrong', 'correct'],
  ['onStrong', 'miss'],
  ['correct', 'paper'],
  ['miss', 'paper'],
  ['focus', 'paper'],
  ['muted', 'paper'],
  ['muted', 'surface'],
];

/** CSS のカスタムプロパティの名前（keyHome → --color-key-home）。 */
export function cssVariableOf(name: ColorName): string {
  return `--color-${name.replace(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`)}`;
}

/** すべての色を style（ふつうは document.documentElement.style）のカスタムプロパティに入れる。 */
export function applyColors(style: Pick<CSSStyleDeclaration, 'setProperty'>): void {
  for (const [name, value] of Object.entries(COLORS) as [ColorName, string][]) {
    style.setProperty(cssVariableOf(name), value);
  }
}

/** #rrggbb の色の相対輝度（WCAG 2）。形がちがうときは例外を投げる。 */
export function relativeLuminance(hex: string): number {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) throw new Error(`#rrggbb の形でない色: ${hex}`);
  const [r, g, b] = [m[1], m[2], m[3]].map((part) => {
    const c = parseInt(part ?? '0', 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** 2 つの色のコントラスト比（1〜21）。 */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}
