import { describe, expect, it } from 'vitest';
import { keyLabel } from './key-label';

describe('keyLabel', () => {
  it.each([
    ['f', 'F'],
    [';', ';'],
    ['1', '1'],
    [' ', 'スペース'],
  ])('%j は %j と出す', (key, label) => {
    expect(keyLabel(key)).toBe(label);
  });
});
