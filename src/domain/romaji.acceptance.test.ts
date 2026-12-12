// 受け入れテスト: docs/spec/romaji-input.md の ROMAJI-*。公開された関数（classifyKey・startJudge・press・guide など）だけを使う。
import { describe, expect, it } from 'vitest';
import { classifyKey, type KeyInput } from './key';
import { guide, isDone, isTypable, missCount, press, startJudge, type JudgeState } from './romaji';

function key(k: string, code: string, extra: Partial<KeyInput> = {}): KeyInput {
  return { key: k, code, ctrlKey: false, altKey: false, metaKey: false, repeat: false, ...extra };
}

/** 英字 1 文字の keydown（日本語入力オフ）。 */
function letter(ch: string, extra: Partial<KeyInput> = {}): KeyInput {
  return key(ch, `Key${ch.toUpperCase()}`, extra);
}

/** キー入力を classifyKey に通し、文字のキーだけ press に渡す。 */
function feed(state: JudgeState, inputs: readonly KeyInput[]): JudgeState {
  let s = state;
  for (const input of inputs) {
    const action = classifyKey(input);
    if (action.kind === 'char') s = press(s, action.ch).state;
  }
  return s;
}

function keysFor(chars: string): KeyInput[] {
  return Array.from(chars).map((ch) => (ch === '-' ? key('-', 'Minus') : ch === ' ' ? key(' ', 'Space') : /[0-9]/.test(ch) ? key(ch, `Digit${ch}`) : letter(ch)));
}

function typed(prompt: string, chars: string): JudgeState {
  return feed(startJudge(prompt), keysFor(chars));
}

function clean(prompt: string, chars: string): boolean {
  const s = typed(prompt, chars);
  return isDone(s) && missCount(s) === 0;
}

function done(prompt: string, chars: string): boolean {
  return isDone(typed(prompt, chars));
}

function guideText(s: JudgeState): string {
  return guide(s).map((p) => p.text).join('');
}

describe('ROMAJI 受け入れ条件', () => {
  it('ROMAJI-1', () => { expect(done('し', 'si')).toBe(true); });
  it('ROMAJI-2', () => { expect(clean('し', 'shi')).toBe(true); });
  it('ROMAJI-3', () => {
    for (const [p, a, b] of [['ち', 'chi', 'ti'], ['つ', 'tsu', 'tu'], ['ふ', 'fu', 'hu'], ['じ', 'ji', 'zi']] as const) {
      expect(done(p, a)).toBe(true);
      expect(done(p, b)).toBe(true);
    }
  });
  it('ROMAJI-4', () => { expect(done('しゃしん', 'shasinn')).toBe(true); });
  it('ROMAJI-5', () => {
    for (const w of ['tya', 'cha', 'cya']) expect(done('ちゃ', w)).toBe(true);
  });
  it('ROMAJI-6', () => {
    for (const w of ['zya', 'ja', 'jya']) expect(done('じゃ', w)).toBe(true);
  });
  it('ROMAJI-7', () => { expect(done('しゃ', 'silya')).toBe(true); });
  it('ROMAJI-8', () => {
    const s = typed('か', 's');
    expect(missCount(s)).toBe(1);
    expect(s.pos).toBe(0);
    expect(isDone(feed(s, keysFor('ka')))).toBe(true);
  });
  it('ROMAJI-9', () => {
    const s = typed('かき', 'kax');
    expect(s.pos).toBe(1);
    expect(isDone(feed(s, keysFor('ki')))).toBe(true);
  });
  it('ROMAJI-10', () => {
    const s = feed(startJudge('か'), [letter('K', { key: 'K' }), letter('A', { key: 'A' })]);
    expect(isDone(s)).toBe(true);
    expect(missCount(s)).toBe(0);
  });
  it('ROMAJI-11', () => {
    const inputs = [
      key('Shift', 'ShiftLeft'),
      key('Control', 'ControlLeft', { ctrlKey: true }),
      key('Alt', 'AltLeft', { altKey: true }),
      key('Meta', 'MetaLeft', { metaKey: true }),
      key('Tab', 'Tab'),
      key('ArrowLeft', 'ArrowLeft'),
      key('ArrowUp', 'ArrowUp'),
    ];
    const before = typed('かき', 'k');
    const after = feed(before, inputs);
    expect(missCount(after)).toBe(0);
    expect(after).toEqual(before);
    expect(isDone(feed(after, keysFor('ai')))).toBe(false);
    expect(isDone(feed(after, keysFor('aki')))).toBe(true);
  });
  it('ROMAJI-12', () => {
    for (const k of [key('1', 'Digit1'), key(' ', 'Space')]) {
      const s = feed(startJudge('か'), [k]);
      expect(missCount(s)).toBe(1);
      expect(s.pos).toBe(0);
    }
  });
  it('ROMAJI-13', () => {
    const s = feed(typed('かき', 'ka'), [key('Backspace', 'Backspace')]);
    expect(s.pos).toBe(1);
    expect(missCount(s)).toBe(0);
    expect(isDone(feed(s, keysFor('ki')))).toBe(true);
  });
  it('ROMAJI-14', () => { expect(done('きって', 'kitte')).toBe(true); });
  it('ROMAJI-15', () => {
    expect(done('きって', 'kiltute')).toBe(true);
    expect(done('きって', 'kixtute')).toBe(true);
  });
  it('ROMAJI-16', () => {
    expect(done('いっしょ', 'issyo')).toBe(true);
    expect(done('いっしょ', 'issho')).toBe(true);
  });
  it('ROMAJI-17', () => {
    expect(clean('さんぽ', 'sanpo')).toBe(true);
    expect(clean('さんぽ', 'sannpo')).toBe(true);
  });
  it('ROMAJI-18', () => {
    const s = typed('ほん', 'hon');
    expect(isDone(s)).toBe(false);
    expect(isDone(feed(s, keysFor('n')))).toBe(true);
  });
  it('ROMAJI-19', () => {
    expect(done('こんにちは', 'konnnitiha')).toBe(true);
    const s = typed('こんにちは', 'konn');
    const t = feed(s, keysFor('i'));
    expect(missCount(t)).toBe(1);
    expect(t.pos).toBe(s.pos);
  });
  it('ROMAJI-20', () => {
    const s = typed('ほんや', 'hon');
    const t = feed(s, keysFor('y'));
    expect(missCount(t)).toBe(1);
    expect(t.pos).toBe(s.pos);
  });
  it('ROMAJI-21', () => { expect(done('ほん', 'hoxn')).toBe(true); });
  it('ROMAJI-22', () => { expect(done('らーめん', 'ra-menn')).toBe(true); });
  it('ROMAJI-23', () => { expect(guideText(startJudge('し'))).toBe('si'); });
  it('ROMAJI-24', () => {
    const s = typed('し', 'sh');
    expect(guideText(s)).toBe('shi');
    expect(guide(s).filter((p) => p.done).map((p) => p.text).join('')).toBe('sh');
  });
  it('ROMAJI-25', () => {
    const s = typed('かき', 'ka');
    const parts = guide(s);
    expect(parts.filter((p) => p.done).map((p) => p.text).join('')).toBe('ka');
    expect(parts.filter((p) => !p.done).map((p) => p.text).join('')).toBe('ki');
  });
  it('ROMAJI-26', () => {
    const s = feed(startJudge('か'), [key('Process', 'KeyK'), key('Process', 'KeyA')]);
    expect(isDone(s)).toBe(true);
    expect(missCount(s)).toBe(0);
  });
  it('ROMAJI-27', () => {
    // US 配列の - は code が Minus（JIS の - は code が Minus でないことがあるので、key だけで判定される）。
    const inputs = [letter('r'), letter('a'), key('-', 'Equal'), letter('m'), letter('e'), letter('n'), letter('n')];
    const s = feed(startJudge('らーめん'), inputs);
    expect(isDone(s)).toBe(true);
    expect(missCount(s)).toBe(0);
    expect(isDone(typed('らーめん', 'ra-menn'))).toBe(true);
  });
  it('ROMAJI-28', () => {
    expect(done('か', 'ca')).toBe(true);
    expect(done('く', 'cu')).toBe(true);
    expect(done('せ', 'ce')).toBe(true);
  });
  it('ROMAJI-29', () => {
    expect(done('あっ', 'altu')).toBe(true);
    expect(done('あっ', 'axtu')).toBe(true);
  });
  it('ROMAJI-30', () => {
    const inputs = [letter('k'), letter('k', { repeat: true }), letter('k', { repeat: true }), letter('k', { repeat: true })];
    const s = feed(startJudge('かき'), inputs);
    expect(missCount(s)).toBe(0);
    expect(s.pos).toBe(0);
    expect(s.pending).toBe('k');
    expect(feed(s, keysFor('a')).pos).toBe(1);
  });
  it('ROMAJI-31', () => {
    expect(done('はなぢ', 'hanadi')).toBe(true);
    expect(done('つづく', 'tuduku')).toBe(true);
  });
  it('ROMAJI-32', () => { expect(done('あっ', 'axtsu')).toBe(true); });
  it('ROMAJI-33', () => {
    for (const w of ['mattya', 'maccha', 'maccya']) expect(done('まっちゃ', w)).toBe(true);
  });
  it('ROMAJI-34', () => {
    for (const w of ['fa', 'hula', 'fuxa']) expect(done('ふぁ', w)).toBe(true);
  });
  it('ROMAJI-35', () => {
    expect(classifyKey(key('Process', 'Minus'))).toEqual({ kind: 'char', ch: '-' });
    expect(classifyKey(key('Process', 'Escape'))).toEqual({ kind: 'escape' });
  });
  it('ROMAJI-3-1', () => {
    for (const p of ['ゔ', 'てぃ', 'でゅ', 'あゔ', 'カタカナ', '漢字', 'abc', 'かa', '']) expect(isTypable(p)).toBe(false);
    for (const p of ['しゃしん', 'ふぁ', 'らーめん', 'あっ']) expect(isTypable(p)).toBe(true);
  });
  it('完了条件: startJudge は isTypable が false のお題に例外を投げる', () => {
    for (const p of ['ゔ', 'てぃ', '', '漢字']) {
      expect(isTypable(p)).toBe(false);
      expect(() => startJudge(p)).toThrow();
    }
  });
});
