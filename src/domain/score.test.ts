// 速さ・得点の計算の細かいところ（docs/spec/game.md「ゲームの終わりと結果」）。受け入れ条件の数字は game.acceptance.test.ts にある。
import { describe, expect, it } from 'vitest';
import { scoreOf, speedOf } from './score';

describe('speedOf', () => {
  it('1 秒ちょうどはそのまま 1 秒、1 秒をこえたらその時間で計算する', () => {
    expect(speedOf(10, 1_000)).toBe(600);
    expect(speedOf(10, 2_000)).toBe(300);
  });

  it('1 秒に満たない・0・負・数でない時間は 1 秒として計算する', () => {
    for (const ms of [999, 0, -5_000, Number.NaN]) expect(speedOf(10, ms)).toBe(600);
  });

  it('小数点以下を切り捨てる', () => {
    expect(speedOf(1, 7_000)).toBe(8);
  });
});

describe('scoreOf', () => {
  it('速さ × 正確さ ÷ 100 の小数点以下を切り捨てる', () => {
    expect(scoreOf(99, 99)).toBe(98);
    expect(scoreOf(0, 100)).toBe(0);
  });
});
