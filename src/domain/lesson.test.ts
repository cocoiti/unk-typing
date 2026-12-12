// きほんの練習の進み方と出題（docs/spec/lessons.md）。キー入力は classifyKey を通して渡す。
import { describe, expect, it } from 'vitest';
import { LESSONS, lessonOf } from '../data/lessons';
import { classifyKey, type KeyInput } from './key';
import { lastPressOf, type LessonState, makeLessonKeys, pressLessonKey, startLesson, summarizeLesson } from './lesson';
import { accuracyOf } from './score';

/** 決まった種から同じ並びを出す乱数（mulberry32）。 */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function key(k: string, code: string, extra: Partial<KeyInput> = {}): KeyInput {
  return { key: k, code, ctrlKey: false, altKey: false, metaKey: false, repeat: false, ...extra };
}

const letter = (ch: string, extra: Partial<KeyInput> = {}) => key(ch, `Key${ch.toUpperCase()}`, extra);
const SPACE = key(' ', 'Space');

function press(state: LessonState, input: KeyInput): LessonState {
  return pressLessonKey(state, classifyKey(input));
}

/** じゅんびの画面からスペースキーで始めた状態。 */
function started(keys: string[]): LessonState {
  return press(startLesson(keys), SPACE);
}

function typing(state: LessonState) {
  if (state.phase !== 'typing') throw new Error(`typing ではなく ${state.phase}`);
  return state;
}

const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);

describe('出題', () => {
  it('レッスン 1〜8 のお題は 20 個で、どれもそのレッスンの対象キー', () => {
    for (const lesson of LESSONS.filter((l) => l.number <= 8)) {
      for (const seed of SEEDS) {
        const keys = makeLessonKeys(lesson, seeded(seed));
        expect(keys).toHaveLength(20);
        expect(keys.filter((k) => !lesson.keys.includes(k))).toEqual([]);
      }
    }
  });

  it('レッスン 9 のお題は 52 個で、A〜Z の 26 キーがどれも出て、; は出ない', () => {
    for (const seed of SEEDS) {
      const keys = makeLessonKeys(lessonOf(9), seeded(seed));
      expect(keys).toHaveLength(52);
      expect(new Set(keys)).toEqual(new Set('abcdefghijklmnopqrstuvwxyz'));
      expect(keys).not.toContain(';');
    }
  });

  it('どのレッスンでも、対象キーはどれも 1 回以上出る', () => {
    for (const lesson of LESSONS) {
      for (const seed of SEEDS) {
        expect(new Set(makeLessonKeys(lesson, seeded(seed)))).toEqual(new Set(lesson.keys));
      }
    }
  });

  it('対象キーが 3 つ以上のレッスン（2〜7、9）では、同じキーが続けて出ない', () => {
    const lessons = LESSONS.filter((l) => l.keys.length >= 3);
    expect(lessons.map((l) => l.number)).toEqual([2, 3, 4, 5, 6, 7, 9]);
    for (const lesson of lessons) {
      for (const seed of SEEDS) {
        const keys = makeLessonKeys(lesson, seeded(seed));
        expect(keys.filter((k, i) => i > 0 && keys[i - 1] === k)).toEqual([]);
      }
    }
  });

  it('対象キーが 2 つのレッスンでは、同じキーが続けて出ることもある', () => {
    const repeats = SEEDS.filter((seed) => {
      const keys = makeLessonKeys(lessonOf(1), seeded(seed));
      return keys.some((k, i) => i > 0 && keys[i - 1] === k);
    });
    expect(repeats.length).toBeGreaterThan(0);
  });

  it('出る順番は乱数で変わる', () => {
    const orders = new Set(SEEDS.map((seed) => makeLessonKeys(lessonOf(4), seeded(seed)).join('')));
    expect(orders.size).toBeGreaterThan(100);
  });

  it.each([
    ['いつも 0', () => 0],
    ['1 に近い', () => 0.9999999999],
    ['範囲の外（1）', () => 1],
    ['範囲の外（負）', () => -0.5],
    ['NaN', () => Number.NaN],
  ])('乱数が%sでも、決まりどおりのお題になる', (_, random) => {
    for (const lesson of LESSONS) {
      const keys = makeLessonKeys(lesson, random);
      expect(keys).toHaveLength(lesson.length);
      expect(new Set(keys)).toEqual(new Set(lesson.keys));
      if (lesson.keys.length >= 3) expect(keys.filter((k, i) => i > 0 && keys[i - 1] === k)).toEqual([]);
    }
  });

  it.each([
    ['対象キーがない', { keys: [], length: 20 }],
    ['対象キーが重なる', { keys: ['a', 'a', 's'], length: 20 }],
    ['打つ数が対象キーより少ない', { keys: ['a', 's', 'd'], length: 2 }],
    ['打つ数が 0', { keys: ['a'], length: 0 }],
    ['打つ数が負', { keys: ['a'], length: -1 }],
    ['打つ数が整数でない', { keys: ['a'], length: 2.5 }],
  ])('%s決まりではお題を作らない', (_, plan) => {
    expect(() => makeLessonKeys(plan, seeded(1))).toThrow();
  });
});

describe('じゅんびの画面', () => {
  it('スペースキーで 1 つめのお題になる', () => {
    expect(started(['f', 'j'])).toEqual({ phase: 'typing', keys: ['f', 'j'], index: 0, misses: 0, wrongKey: null });
  });

  it.each([
    ['英字', letter('f')],
    ['Enter', key('Enter', 'Enter')],
    ['数字', key('1', 'Digit1')],
    ['押しっぱなしのスペース', key(' ', 'Space', { repeat: true })],
  ])('%sでは始まらず、じゅんびのまま', (_, input) => {
    const ready = startLesson(['f', 'j']);
    expect(press(ready, input)).toBe(ready);
  });

  it('お題がないレッスンは始めない', () => {
    expect(() => startLesson([])).toThrow();
  });
});

describe('お題のキーを打つ', () => {
  it('お題と同じキーで次のお題へ進む', () => {
    expect(typing(press(started(['f', 'j', 'f']), letter('f')))).toMatchObject({ index: 1, misses: 0, wrongKey: null });
  });

  it('お題とちがう英字はミスになり、押したキーを覚え、お題は変わらない', () => {
    expect(typing(press(started(['f', 'j']), letter('j')))).toMatchObject({ index: 0, misses: 1, wrongKey: 'j' });
  });

  it('ミスのあとで正しく押すと次へ進み、ミスの数はへらず、まちがいの印は消える', () => {
    let s = started(['f', 'j', 'f']);
    s = press(s, letter('d'));
    s = press(s, letter('f'));
    expect(typing(s)).toMatchObject({ index: 1, misses: 1, wrongKey: null });
  });

  it.each([
    ['Shift を押しながら', key('F', 'KeyF')],
    ['Caps Lock がオンで', key('F', 'KeyF')],
    ['日本語入力がオンで', key('Process', 'KeyF')],
  ])('%s押しても正解になる', (_, input) => {
    expect(typing(press(started(['f', 'j']), input)).index).toBe(1);
  });

  it.each([
    ['Enter', key('Enter', 'Enter')],
    ['Tab', key('Tab', 'Tab')],
    ['矢印キー', key('ArrowLeft', 'ArrowLeft')],
    ['Shift だけ', key('Shift', 'ShiftLeft')],
    ['Ctrl + お題のキー', letter('f', { ctrlKey: true })],
    ['Alt + ちがうキー', letter('j', { altKey: true })],
    ['Meta + お題のキー', letter('f', { metaKey: true })],
    ['お題のキーの押しっぱなし', letter('f', { repeat: true })],
    ['ちがうキーの押しっぱなし', letter('j', { repeat: true })],
  ])('%sは正解にもミスにもならない', (_, input) => {
    const s = started(['f', 'j']);
    expect(press(s, input)).toBe(s);
  });

  it.each([
    ['スペースキー', SPACE],
    [';', key(';', 'Semicolon')],
    ['数字', key('1', 'Digit1')],
  ])('お題が英字のときの%sはミスになる', (_, input) => {
    expect(typing(press(started(['f', 'j']), input)).misses).toBe(1);
  });

  it('最後のお題を正しく押すと終わり、そのあとのキーでは変わらない', () => {
    let s = started(['f', 'j']);
    s = press(s, letter('f'));
    s = press(s, letter('d'));
    s = press(s, letter('j'));
    expect(s).toEqual({ phase: 'done', keys: ['f', 'j'], misses: 1 });
    expect(press(s, letter('f'))).toBe(s);
  });
});

describe('結果', () => {
  function finish(length: number, misses: number) {
    const keys = Array<string>(length).fill('f');
    let s = started(keys);
    for (let i = 0; i < misses; i++) s = press(s, letter('j'));
    for (let i = 0; i < length; i++) s = press(s, letter('f'));
    if (s.phase !== 'done') throw new Error('終わっていない');
    return summarizeLesson(s);
  }

  it.each([
    [5, { typed: 20, misses: 5, accuracy: 80 }],
    [0, { typed: 20, misses: 0, accuracy: 100 }],
    [1, { typed: 20, misses: 1, accuracy: 95 }],
    [25, { typed: 20, misses: 25, accuracy: 44 }],
  ])('20 キーをミス %i 回で終えた結果', (misses, expected) => {
    expect(finish(20, misses)).toEqual(expected);
  });

  it('正確さは切り捨て、打った数もミスも 0 なら 0', () => {
    expect(accuracyOf(52, 1)).toBe(98);
    expect(accuracyOf(2, 1)).toBe(66);
    expect(accuracyOf(0, 0)).toBe(0);
    expect(accuracyOf(0, 3)).toBe(0);
  });
});

describe('lastPressOf', () => {
  it('打つ前・じゅんびの画面・打ち終えたあとは null、まちがえたら miss、正しく打ったら correct', () => {
    expect(lastPressOf(startLesson(['a', 's']))).toBeNull();
    const first = started(['a', 's']);
    expect(lastPressOf(first)).toBeNull();
    const miss = press(first, letter('k'));
    expect(lastPressOf(miss)).toBe('miss');
    const correct = press(miss, letter('a'));
    expect(lastPressOf(correct)).toBe('correct');
    expect(lastPressOf(press(correct, letter('k')))).toBe('miss');
    const done = press(correct, letter('s'));
    expect(done.phase).toBe('done');
    expect(lastPressOf(done)).toBeNull();
  });
});
