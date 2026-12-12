import { describe, expect, it } from 'vitest';
import { classifyKey, type KeyInput } from './key';
import { guide, isDone, isTypable, missCount, press, startJudge, type JudgeState } from './romaji';

/** 文字を順に打つ。 */
function typeChars(state: JudgeState, chars: string): JudgeState {
  return Array.from(chars).reduce((s, ch) => press(s, ch).state, state);
}

/** お題を最初から chars のとおりに打った状態。 */
function typed(prompt: string, chars: string): JudgeState {
  return typeChars(startJudge(prompt), chars);
}

/** お題を chars のとおりに打って、ミスなしで打ち終えたか。 */
function typesCleanly(prompt: string, chars: string): boolean {
  const state = typed(prompt, chars);
  return isDone(state) && missCount(state) === 0;
}

function keyInput(key: string, code: string, extra: Partial<KeyInput> = {}): KeyInput {
  return { key, code, ctrlKey: false, altKey: false, metaKey: false, repeat: false, ...extra };
}

/** 英字のキーを、日本語入力がオフのときの形で作る。 */
function letterKey(ch: string, extra: Partial<KeyInput> = {}): KeyInput {
  return keyInput(ch, `Key${ch.toUpperCase()}`, extra);
}

/** キーの入力を classifyKey に通して、文字のキーだけを判定に渡す。 */
function pressKey(state: JudgeState, input: KeyInput): JudgeState {
  const action = classifyKey(input);
  return action.kind === 'char' ? press(state, action.ch).state : state;
}

function pressKeys(state: JudgeState, inputs: readonly KeyInput[]): JudgeState {
  return inputs.reduce(pressKey, state);
}

/** 位置とミスの数（変わらないことを確かめるため）。 */
function progress(state: JudgeState) {
  return { guide: guide(state), misses: missCount(state), done: isDone(state) };
}

describe('ROMAJI: 複数の打ち方', () => {
  it('ROMAJI-1: お題「し」で s i と打つと打てた', () => {
    expect(typesCleanly('し', 'si')).toBe(true);
  });

  it('ROMAJI-2: お題「し」で s h i と打つと打てて、ミスは 0 のまま', () => {
    const state = startJudge('し');
    const results = Array.from('shi').reduce<{ s: JudgeState; r: string[] }>(
      ({ s, r }, ch) => {
        const out = press(s, ch);
        return { s: out.state, r: [...r, out.result] };
      },
      { s: state, r: [] },
    );
    expect(results.r).toEqual(['correct', 'correct', 'correct']);
    expect(isDone(results.s)).toBe(true);
    expect(missCount(results.s)).toBe(0);
  });

  it.each([
    ['ち', 'chi'],
    ['つ', 'tsu'],
    ['ふ', 'fu'],
    ['じ', 'ji'],
    ['ち', 'ti'],
    ['つ', 'tu'],
    ['ふ', 'hu'],
    ['じ', 'zi'],
  ])('ROMAJI-3: お題「%s」を %s で打つと打てた', (prompt, chars) => {
    expect(typesCleanly(prompt, chars)).toBe(true);
  });

  it('ROMAJI-4: お題「しゃしん」を shasinn と打つと打てた', () => {
    expect(typesCleanly('しゃしん', 'shasinn')).toBe(true);
  });

  it.each(['tya', 'cha', 'cya'])('ROMAJI-5: お題「ちゃ」を %s で打つと打てた', (chars) => {
    expect(typesCleanly('ちゃ', chars)).toBe(true);
  });

  it.each(['zya', 'ja', 'jya'])('ROMAJI-6: お題「じゃ」を %s で打つと打てた', (chars) => {
    expect(typesCleanly('じゃ', chars)).toBe(true);
  });

  it('ROMAJI-7: お題「しゃ」を silya と打つと打てた', () => {
    expect(typesCleanly('しゃ', 'silya')).toBe(true);
  });

  it.each([
    ['か', 'ca'],
    ['く', 'cu'],
    ['せ', 'ce'],
  ])('ROMAJI-28: お題「%s」を %s で打つと打てた', (prompt, chars) => {
    expect(typesCleanly(prompt, chars)).toBe(true);
  });

  it.each([
    ['はなぢ', 'hanadi'],
    ['つづく', 'tuduku'],
  ])('ROMAJI-31: お題「%s」を %s で打つと打てた', (prompt, chars) => {
    expect(typesCleanly(prompt, chars)).toBe(true);
  });

  it.each(['fa', 'hula', 'fuxa'])('ROMAJI-34: お題「ふぁ」を %s で打つと打てた', (chars) => {
    expect(typesCleanly('ふぁ', chars)).toBe(true);
  });

  it('ROMAJI-22: お題「らーめん」を ra-menn と打つと打てた', () => {
    expect(typesCleanly('らーめん', 'ra-menn')).toBe(true);
  });
});

describe('ROMAJI: ミス', () => {
  it('ROMAJI-8: お題「か」で s を打つとミスが 1 つ数えられ、位置は進まず、続けて k a で打てた', () => {
    const start = startJudge('か');
    const out = press(start, 's');
    expect(out.result).toBe('miss');
    expect(missCount(out.state)).toBe(1);
    expect(guide(out.state)).toEqual(guide(start));
    const after = typeChars(out.state, 'ka');
    expect(isDone(after)).toBe(true);
    expect(missCount(after)).toBe(1);
  });

  it('ROMAJI-9: お題「かき」で k a のあとに x を打っても「か」は打てたままで、続けて k i で打てた', () => {
    const out = press(typed('かき', 'ka'), 'x');
    expect(out.result).toBe('miss');
    expect(guide(out.state)).toEqual([
      { text: 'ka', done: true },
      { text: 'ki', done: false },
    ]);
    expect(isDone(typeChars(out.state, 'ki'))).toBe(true);
  });

  it.each(['1', ' '])('ROMAJI-12: お題「か」で %j を打つとミスが 1 つ数えられ、位置は進まない', (ch) => {
    const start = startJudge('か');
    const out = press(start, ch);
    expect(out.result).toBe('miss');
    expect(missCount(out.state)).toBe(1);
    expect(guide(out.state)).toEqual(guide(start));
  });
});

describe('ROMAJI: キーの読み取りを通した判定', () => {
  it('ROMAJI-10: お題「か」で K A（大文字）と打つと打てて、ミスは 0 のまま', () => {
    const state = pressKeys(startJudge('か'), [
      keyInput('K', 'KeyK'),
      keyInput('A', 'KeyA'),
    ]);
    expect(isDone(state)).toBe(true);
    expect(missCount(state)).toBe(0);
  });

  it('ROMAJI-11: お題の途中で Shift・Ctrl・Alt・Meta・Tab・矢印キーだけを押しても、ミスも位置も変わらない', () => {
    const middle = typed('かき', 'k');
    const state = pressKeys(middle, [
      keyInput('Shift', 'ShiftLeft'),
      keyInput('Control', 'ControlLeft', { ctrlKey: true }),
      keyInput('Alt', 'AltLeft', { altKey: true }),
      keyInput('Meta', 'MetaLeft', { metaKey: true }),
      keyInput('Tab', 'Tab'),
      keyInput('ArrowLeft', 'ArrowLeft'),
      keyInput('ArrowRight', 'ArrowRight'),
      keyInput('ArrowUp', 'ArrowUp'),
      keyInput('ArrowDown', 'ArrowDown'),
    ]);
    expect(progress(state)).toEqual(progress(middle));
    expect(missCount(state)).toBe(0);
  });

  it('ROMAJI-11: Ctrl・Alt・Meta を押しながら英字を打っても、ミスも位置も変わらない', () => {
    const middle = typed('かき', 'k');
    const state = pressKeys(middle, [
      letterKey('a', { ctrlKey: true }),
      letterKey('x', { altKey: true }),
      letterKey('a', { metaKey: true }),
    ]);
    expect(progress(state)).toEqual(progress(middle));
  });

  it('ROMAJI-13: お題「かき」で k a のあとに Backspace を押しても位置は戻らず、続けて k i で打てた', () => {
    const afterKa = pressKeys(startJudge('かき'), [letterKey('k'), letterKey('a')]);
    const afterBackspace = pressKey(afterKa, keyInput('Backspace', 'Backspace'));
    expect(progress(afterBackspace)).toEqual(progress(afterKa));
    const state = pressKeys(afterBackspace, [letterKey('k'), letterKey('i')]);
    expect(isDone(state)).toBe(true);
    expect(missCount(state)).toBe(0);
  });

  it('ROMAJI-26: 日本語入力がオンで（key が Process）お題「か」を k a と打つと、Enter なしで打てた', () => {
    const state = pressKeys(startJudge('か'), [keyInput('Process', 'KeyK'), keyInput('Process', 'KeyA')]);
    expect(isDone(state)).toBe(true);
    expect(missCount(state)).toBe(0);
  });

  it('ROMAJI-27: US 配列で - を出すキーの code が JIS とちがっても、お題「らーめん」を ra-menn と打てた', () => {
    const keys = (minusCode: string) =>
      Array.from('ra-menn', (ch) => (ch === '-' ? keyInput('-', minusCode) : letterKey(ch)));
    const jis = pressKeys(startJudge('らーめん'), keys('Minus'));
    const us = pressKeys(startJudge('らーめん'), keys('NumpadSubtract'));
    expect(isDone(jis)).toBe(true);
    expect(isDone(us)).toBe(true);
    expect(missCount(us)).toBe(0);
  });

  it('ROMAJI-30: お題「かき」で k を押しっぱなしにしても 1 文字ぶんだけ進み、ミスは増えない', () => {
    const start = startJudge('かき');
    const once = pressKey(start, letterKey('k'));
    const held = pressKeys(once, [letterKey('k', { repeat: true }), letterKey('k', { repeat: true })]);
    expect(guide(once)).toEqual([
      { text: 'k', done: true },
      { text: 'a', done: false },
      { text: 'ki', done: false },
    ]);
    expect(progress(held)).toEqual(progress(once));
    expect(missCount(held)).toBe(0);
  });
});

describe('ROMAJI: 「っ」', () => {
  it('ROMAJI-14: お題「きって」を kitte と打つと打てた', () => {
    expect(typesCleanly('きって', 'kitte')).toBe(true);
  });

  it.each(['kiltute', 'kixtute'])('ROMAJI-15: お題「きって」を %s と打つと打てた', (chars) => {
    expect(typesCleanly('きって', chars)).toBe(true);
  });

  it.each(['issyo', 'issho'])('ROMAJI-16: お題「いっしょ」を %s と打つと打てた', (chars) => {
    expect(typesCleanly('いっしょ', chars)).toBe(true);
  });

  it.each(['altu', 'axtu'])('ROMAJI-29: お題「あっ」を %s と打つと打てた', (chars) => {
    expect(typesCleanly('あっ', chars)).toBe(true);
  });

  it('ROMAJI-29: お題「あっ」（「っ」が最後）は子音を重ねて打てない', () => {
    expect(press(typed('あっ', 'a'), 't').result).toBe('miss');
  });

  it('ROMAJI-32: お題「あっ」を axtsu と打つと打てた', () => {
    expect(typesCleanly('あっ', 'axtsu')).toBe(true);
  });

  it.each(['mattya', 'maccha', 'maccya'])('ROMAJI-33: お題「まっちゃ」を %s と打つと打てた', (chars) => {
    expect(typesCleanly('まっちゃ', chars)).toBe(true);
  });
});

describe('ROMAJI: 「ん」', () => {
  it.each(['sanpo', 'sannpo'])('ROMAJI-17: お題「さんぽ」を %s と打つと打てて、ミスは 0 のまま', (chars) => {
    expect(typesCleanly('さんぽ', chars)).toBe(true);
  });

  it('ROMAJI-18: お題「ほん」で h o n まではまだ打ち終えず、もう 1 つ n で打てた', () => {
    const hon = typed('ほん', 'hon');
    expect(isDone(hon)).toBe(false);
    expect(isDone(typeChars(hon, 'n'))).toBe(true);
  });

  it('ROMAJI-19: お題「こんにちは」を konnnitiha と打つと打てた', () => {
    expect(typesCleanly('こんにちは', 'konnnitiha')).toBe(true);
  });

  it('ROMAJI-19: お題「こんにちは」で konn のあとに i を打つとミスが 1 つ数えられ、位置は進まない', () => {
    const konn = typed('こんにちは', 'konn');
    const out = press(konn, 'i');
    expect(out.result).toBe('miss');
    expect(missCount(out.state)).toBe(1);
    expect(guide(out.state)).toEqual(guide(konn));
  });

  it('ROMAJI-20: お題「ほんや」で h o n のあとに y を打つとミスが 1 つ数えられ、位置は進まない', () => {
    const hon = typed('ほんや', 'hon');
    const out = press(hon, 'y');
    expect(out.result).toBe('miss');
    expect(missCount(out.state)).toBe(1);
    expect(guide(out.state)).toEqual(guide(hon));
  });

  it('ROMAJI-21: お題「ほん」を hoxn と打つと打てた', () => {
    expect(typesCleanly('ほん', 'hoxn')).toBe(true);
  });
});

describe('ROMAJI: ガイド', () => {
  it('ROMAJI-23: お題「し」をまだ何も打っていないとき、ガイドは si', () => {
    expect(guide(startJudge('し'))).toEqual([{ text: 'si', done: false }]);
  });

  it('ROMAJI-24: お題「し」で s h と打つと、ガイドが shi に切りかわる', () => {
    expect(guide(typed('し', 'sh'))).toEqual([
      { text: 'sh', done: true },
      { text: 'i', done: false },
    ]);
  });

  it('ROMAJI-25: お題「かき」で k a まで打つと、ka は打てたところ、ki はまだのところ', () => {
    expect(guide(typed('かき', 'ka'))).toEqual([
      { text: 'ka', done: true },
      { text: 'ki', done: false },
    ]);
  });
});

describe('ROMAJI: お題にできるか', () => {
  it.each(['ゔ', 'てぃ', 'でゅ', 'カ', 'ほんや本', 'ka', 'かa', ''])('ROMAJI-3-1: %j はお題にできない', (prompt) => {
    expect(isTypable(prompt)).toBe(false);
  });

  it.each(['しゃしん', 'ふぁ', 'らーめん', 'あっ'])('ROMAJI-3-1: %j はお題にできる', (prompt) => {
    expect(isTypable(prompt)).toBe(true);
  });

  it.each(['ゃ', 'かゃ', 'ふゃ', 'しぁ', 'ふぅ', 'くゎ', 'ゐ', 'ゑ', 'しゃゃ', 'か\u3099'])(
    '小さい字が決まった位置にない並びと、五十音にない字（%j）はお題にできない',
    (prompt) => {
      expect(isTypable(prompt)).toBe(false);
    },
  );

  it.each(['っか', 'んー', 'ぢゃ', 'ぴょ', 'ふぉ', 'が'])('%j はお題にできる', (prompt) => {
    expect(isTypable(prompt)).toBe(true);
  });

  it('startJudge は isTypable が false のお題に例外を投げる', () => {
    expect(() => startJudge('てぃ')).toThrow();
    expect(() => startJudge('')).toThrow();
  });
});

describe('press の呼び方の誤り', () => {
  it('打ち終えたお題に打つと例外を投げる', () => {
    expect(() => press(typed('か', 'ka'), 'k')).toThrow();
  });

  it('1 文字でない文字を渡すと例外を投げる', () => {
    expect(() => press(startJudge('か'), 'ka')).toThrow();
    expect(() => press(startJudge('か'), '')).toThrow();
  });
});
