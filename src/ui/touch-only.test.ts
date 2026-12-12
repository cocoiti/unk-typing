import { describe, expect, it } from 'vitest';
import { ANY_FINE_POINTER_QUERY, isTouchOnly, type MatchMedia, TOUCH_PRIMARY_QUERY } from './touch-only';

/** 指定した問い合わせだけが真になる matchMedia。 */
function media(...trueQueries: string[]): MatchMedia {
  return (query) => ({ matches: trueQueries.includes(query) });
}

describe('タッチだけで操作する端末の見分け（platform.md「対応する端末と入力」、PLAT-11・12）', () => {
  it('PLAT-11: ポインターが粗くホバーできず、細かいポインターがないときは真', () => {
    expect(isTouchOnly(media(TOUCH_PRIMARY_QUERY))).toBe(true);
  });

  it('PLAT-12: 細かいポインター（マウス・タッチパッド）がどれかあれば偽', () => {
    expect(isTouchOnly(media(TOUCH_PRIMARY_QUERY, ANY_FINE_POINTER_QUERY))).toBe(false);
    expect(isTouchOnly(media(ANY_FINE_POINTER_QUERY))).toBe(false);
  });

  it('PLAT-12: ポインターが粗くない、またはホバーできる端末（どちらの問い合わせも偽）では偽', () => {
    expect(isTouchOnly(media())).toBe(false);
  });

  it('matchMedia がないときは偽', () => {
    expect(isTouchOnly(undefined)).toBe(false);
  });

  it('matchMedia が例外を投げたときは偽', () => {
    expect(
      isTouchOnly(() => {
        throw new Error('matchMedia が使えない');
      }),
    ).toBe(false);
    // 2 つめの問い合わせで投げたときも偽。
    expect(
      isTouchOnly((query) => {
        if (query === ANY_FINE_POINTER_QUERY) throw new Error('any-pointer が使えない');
        return { matches: true };
      }),
    ).toBe(false);
  });

  it('問い合わせの文字列は SPEC の条件のとおり', () => {
    expect(TOUCH_PRIMARY_QUERY).toBe('(pointer: coarse) and (hover: none)');
    expect(ANY_FINE_POINTER_QUERY).toBe('(any-pointer: fine)');
  });
});
