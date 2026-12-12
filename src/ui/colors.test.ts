// 画面の色（docs/spec/presentation.md「動きと見やすさ」）。色は colors.ts にだけ書き、app.css は var(--color-*) だけを使う。
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyColors, COLORS, type ColorName, contrastRatio, cssVariableOf, relativeLuminance, TEXT_PAIRS } from './colors';

const css = readFileSync(new URL('./app.css', import.meta.url), 'utf8');

describe('colors', () => {
  it('LOOK-21: 文字と地のすべての組のコントラスト比が 4.5:1 以上ある', () => {
    const low = TEXT_PAIRS.map(([text, background]) => ({ text, background, ratio: contrastRatio(COLORS[text], COLORS[background]) })).filter(
      ({ ratio }) => ratio < 4.5,
    );
    expect(low).toEqual([]);
  });

  it('コントラスト比の計算は、白と黒で 21、同じ色で 1、うすい灰色と白で 4.5 未満になる', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 5);
    expect(contrastRatio('#777777', '#777777')).toBe(1);
    expect(contrastRatio('#999999', '#ffffff')).toBeLessThan(4.5);
  });

  it('#rrggbb の形でない色は例外を投げる', () => {
    for (const bad of ['', '#fff', 'ffffff', '#gggggg', 'red', '#ffffff00']) expect(() => relativeLuminance(bad), bad).toThrow();
  });

  it('applyColors はすべての色を --color-<名前> に入れる', () => {
    const set = new Map<string, string>();
    applyColors({ setProperty: (name: string, value: string | null) => set.set(name, value ?? '') });
    expect(set.size).toBe(Object.keys(COLORS).length);
    expect(set.get('--color-key-home')).toBe(COLORS.keyHome);
    expect(set.get('--color-on-strong')).toBe(COLORS.onStrong);
    expect(cssVariableOf('ink')).toBe('--color-ink');
  });

  it('app.css に色の値を直接書かず、使う var(--color-*) はどれも colors.ts にある', () => {
    expect(css.match(/#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/gi) ?? []).toEqual([]);
    const known = new Set((Object.keys(COLORS) as ColorName[]).map(cssVariableOf));
    const used = [...css.matchAll(/var\((--color-[a-z-]+)\)/g)].map((m) => m[1] ?? '');
    expect(used.length).toBeGreaterThan(0);
    expect(used.filter((name) => !known.has(name))).toEqual([]);
  });
});
