// 案内役のせりふのデータと選び方（docs/spec/presentation.md「案内役のキャラクター」）。
import { describe, expect, it } from 'vitest';
import { createLinePicker, LINE_SCENES, LINES, type LineScene, resultScene } from './lines';

/** ひらがな・カタカナ・数字（と、くぎりの記号・空白）だけで書かれているか。 */
const KANA_ONLY = /^[\p{Script=Hiragana}\p{Script=Katakana}ー0-9０-９ 　、。！？・〜]+$/u;
/** けなすことば。 */
const PUT_DOWNS = ['へた', 'ヘタ', 'だめ', 'ダメ', 'できない', 'おそい', 'ざんねん'];
/** もう一度さそうことば。 */
const INVITES = ['もういちど', 'もういっかい'];

const EMPTY: Readonly<Record<LineScene, readonly string[]>> = { first: [], start: [], good: [], bad: [] };

describe('せりふのデータ', () => {
  it('4 つの場面それぞれに 4 つ以上の候補があり、同じ場面に同じせりふがない', () => {
    expect(LINE_SCENES).toEqual(['first', 'start', 'good', 'bad']);
    for (const scene of LINE_SCENES) {
      expect({ scene, enough: LINES[scene].length >= 4 }).toEqual({ scene, enough: true });
      expect(new Set(LINES[scene]).size).toBe(LINES[scene].length);
    }
  });

  it('どのせりふもひらがな・カタカナ・数字だけで書かれている', () => {
    const bad = LINE_SCENES.flatMap((scene) => LINES[scene].filter((line) => !KANA_ONLY.test(line)));
    expect(bad).toEqual([]);
    expect(KANA_ONLY.test('いっしょに 遊ぼう')).toBe(false);
  });

  it('LOOK-4: よい結果とよくない結果のせりふは別の内容で、よくない結果のせりふにけなすことばがなく、もう一度さそうことばが入る', () => {
    expect(LINES.good.filter((line) => LINES.bad.includes(line))).toEqual([]);
    const putDowns = LINES.bad.filter((line) => PUT_DOWNS.some((word) => line.includes(word)));
    expect(putDowns).toEqual([]);
    const noInvite = LINES.bad.filter((line) => !INVITES.some((word) => line.includes(word)));
    expect(noInvite).toEqual([]);
  });
});

describe('resultScene', () => {
  const none = { medalUp: false, bestUpdated: false };

  it('新しいメダル・じこベストのこうしん・正確さ 90% 以上のどれかなら good', () => {
    expect(resultScene({ medalUp: true, bestUpdated: false }, 50)).toBe('good');
    expect(resultScene({ medalUp: false, bestUpdated: true }, 50)).toBe('good');
    expect(resultScene(none, 90)).toBe('good');
    expect(resultScene(none, 100)).toBe('good');
  });

  it('どれにもあてはまらなければ bad', () => {
    expect(resultScene(none, 89)).toBe('bad');
    expect(resultScene(none, 0)).toBe('bad');
  });
});

describe('createLinePicker', () => {
  it('LOOK-22: 同じ場面で、直前と同じせりふを続けて出さない', () => {
    for (const r of [0, 0.5, 0.99]) {
      const next = createLinePicker(() => r);
      for (const scene of LINE_SCENES) {
        let previous = next(scene);
        for (let i = 0; i < 10; i++) {
          const line = next(scene);
          expect(LINES[scene]).toContain(line);
          expect(line).not.toBe(previous);
          previous = line;
        }
      }
    }
  });

  it('場面ごとに別々に覚える', () => {
    const lines = { ...EMPTY, good: ['a', 'b'], bad: ['a', 'b'] };
    const next = createLinePicker(() => 0, lines);
    expect(next('good')).toBe('a');
    expect(next('bad')).toBe('a');
    expect(next('good')).toBe('b');
  });

  it('候補が 1 つしかなければ、それを出しつづける', () => {
    const next = createLinePicker(() => 0.7, { ...EMPTY, first: ['a'] });
    expect([next('first'), next('first')]).toEqual(['a', 'a']);
  });

  it('乱数が範囲の外（1・負・NaN）でも候補の中から選ぶ', () => {
    for (const r of [1, -1, Number.NaN]) {
      expect(LINES.start).toContain(createLinePicker(() => r)('start'));
    }
  });

  it('場面に候補がないときは例外を投げる', () => {
    expect(() => createLinePicker(Math.random, EMPTY)('first')).toThrow();
  });
});
