import { describe, expect, it } from 'vitest';
import { moveIndex } from './list-navigation';

describe('えらぶ画面の矢印キー（players.md「遊ぶ人をえらぶ」）', () => {
  it.each([
    ['ArrowDown', 0, 1],
    ['ArrowRight', 1, 2],
    ['ArrowUp', 2, 1],
    ['ArrowLeft', 1, 0],
  ])('%s で %i から %i に動く', (key, from, to) => {
    expect(moveIndex(key, from, 3)).toBe(to);
  });

  it('はしでは止まる', () => {
    expect(moveIndex('ArrowUp', 0, 3)).toBe(0);
    expect(moveIndex('ArrowDown', 2, 3)).toBe(2);
  });

  it('矢印キーでないとき、一覧が空のときは動かさない', () => {
    expect(moveIndex('Enter', 0, 3)).toBeNull();
    expect(moveIndex('a', 0, 3)).toBeNull();
    expect(moveIndex('constructor', 0, 3)).toBeNull();
    expect(moveIndex('ArrowDown', 0, 0)).toBeNull();
  });
});
