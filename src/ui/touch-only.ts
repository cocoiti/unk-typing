// タッチだけで操作する端末か（docs/spec/platform.md「対応する端末と入力」）。最初の画面の「キーボードを つないで あそんでね」の案内に使う。
// 案内は先へ進むことを止めないので、見分けられないときは「タッチだけではない」（案内を出さない）にたおす。

/** matchMedia のうち、使うところ。 */
export type MatchMedia = (query: string) => { readonly matches: boolean };

/** 主なポインターが粗く、ホバーできない（指で触る画面）。 */
export const TOUCH_PRIMARY_QUERY = '(pointer: coarse) and (hover: none)';
/** マウス・タッチパッドなどの細かいポインターがどれか 1 つでもある。 */
export const ANY_FINE_POINTER_QUERY = '(any-pointer: fine)';

/**
 * タッチだけで操作する端末なら true。
 * (pointer: coarse) and (hover: none) が真で、(any-pointer: fine) が偽のときだけ真。
 * matchMedia がない・例外を投げたときは false。
 */
export function isTouchOnly(matchMedia: MatchMedia | undefined): boolean {
  if (typeof matchMedia !== 'function') return false;
  try {
    return matchMedia(TOUCH_PRIMARY_QUERY).matches && !matchMedia(ANY_FINE_POINTER_QUERY).matches;
  } catch {
    return false;
  }
}

/** このブラウザがタッチだけで操作する端末か。 */
export function isTouchOnlyBrowser(): boolean {
  if (typeof window === 'undefined') return false;
  return isTouchOnly(typeof window.matchMedia === 'function' ? (query) => window.matchMedia(query) : undefined);
}
