import { describe, expect, it } from 'vitest';
import { classifyKey, type KeyInput } from './key';

function keyInput(key: string, code: string, extra: Partial<KeyInput> = {}): KeyInput {
  return { key, code, ctrlKey: false, altKey: false, metaKey: false, repeat: false, ...extra };
}

describe('ROMAJI-35: ブラウザがキーの文字を返さないときは位置から読む', () => {
  it('ROMAJI-35: key が Process で code が Minus のキーは - を打ったとあつかう', () => {
    expect(classifyKey(keyInput('Process', 'Minus'))).toEqual({ kind: 'char', ch: '-' });
  });

  it('ROMAJI-35: key が Process で code が Escape のキーは Esc を押したとあつかう', () => {
    expect(classifyKey(keyInput('Process', 'Escape'))).toEqual({ kind: 'escape' });
  });
});

describe('classifyKey（romaji-input.md「受け付ける文字」「キーボード配列」）', () => {
  it.each([
    ['a', 'KeyA', 'a'],
    ['Z', 'KeyZ', 'z'],
    ['1', 'Digit1', '1'],
    [' ', 'Space', ' '],
    [';', 'Semicolon', ';'],
    ['-', 'Minus', '-'],
  ])('文字のキー %j は、その文字（英字は小文字）になる', (key, code, ch) => {
    expect(classifyKey(keyInput(key, code))).toEqual({ kind: 'char', ch });
  });

  it('Enter と Esc は key で見分ける', () => {
    expect(classifyKey(keyInput('Enter', 'Enter'))).toEqual({ kind: 'enter' });
    expect(classifyKey(keyInput('Escape', 'Escape'))).toEqual({ kind: 'escape' });
  });

  it.each(['Shift', 'CapsLock', 'Tab', 'Backspace', 'ArrowUp', 'F1', 'Control', 'Alt', 'Meta'])(
    '文字を出さないキー %s は数えないキーになる',
    (key) => {
      expect(classifyKey(keyInput(key, key))).toEqual({ kind: 'ignore' });
    },
  );

  it.each([
    [{ ctrlKey: true }],
    [{ altKey: true }],
    [{ metaKey: true }],
    [{ repeat: true }],
  ])('Ctrl・Alt・Meta を押しながらのキーと、押しっぱなしのくり返し（%j）は数えないキーになる', (extra) => {
    expect(classifyKey(keyInput('a', 'KeyA', extra))).toEqual({ kind: 'ignore' });
    expect(classifyKey(keyInput('Enter', 'Enter', extra))).toEqual({ kind: 'ignore' });
  });

  it.each([
    ['Process', 'KeyQ', { kind: 'char', ch: 'q' }],
    ['Unidentified', 'Semicolon', { kind: 'char', ch: ';' }],
    ['Dead', 'Space', { kind: 'char', ch: ' ' }],
    ['か', 'KeyK', { kind: 'char', ch: 'k' }],
    ['ｋ', 'KeyK', { kind: 'char', ch: 'k' }],
    ['Process', 'Enter', { kind: 'enter' }],
    ['Process', 'NumpadEnter', { kind: 'enter' }],
  ])('文字を返さない key %j は code %s の位置から読む', (key, code, action) => {
    expect(classifyKey(keyInput(key, code))).toEqual(action);
  });

  it.each(['Digit1', 'ShiftLeft', 'Backspace', 'IntlYen', 'constructor', ''])(
    '位置から読むとき、英字 26 キー・-・;・スペース・Enter・Esc 以外の code（%j）は数えないキーになる',
    (code) => {
      expect(classifyKey(keyInput('Process', code))).toEqual({ kind: 'ignore' });
    },
  );

  it('key が空のキーは数えないキーになる', () => {
    expect(classifyKey(keyInput('', 'KeyA'))).toEqual({ kind: 'ignore' });
  });
});
