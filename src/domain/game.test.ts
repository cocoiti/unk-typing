// ことばのゲームの進み方と出題の細かいところ（docs/spec/game.md「ゲームの始まり」「ことばを打つ」「出題」「ゲームの終わりと結果」）。
// 受け入れ条件そのものは game.acceptance.test.ts にある。
import { describe, expect, it } from 'vitest';
import { type GameState, pickWords, pressGameKey, startGame, summarizeGame } from './game';
import { classifyKey, type KeyAction, type KeyInput } from './key';

function key(k: string, code: string, extra: Partial<KeyInput> = {}): KeyInput {
  return { key: k, code, ctrlKey: false, altKey: false, metaKey: false, repeat: false, ...extra };
}

const letter = (ch: string, extra: Partial<KeyInput> = {}) => key(ch, `Key${ch.toUpperCase()}`, extra);
const SPACE = key(' ', 'Space');

function press(state: GameState, input: KeyInput, now = 0): GameState {
  return pressGameKey(state, classifyKey(input), now);
}

function typeAll(state: GameState, chars: string, now = 0): GameState {
  let s = state;
  for (const ch of chars) s = press(s, letter(ch), now);
  return s;
}

function typing(state: GameState) {
  if (state.phase !== 'typing') throw new Error(`typing ではなく ${state.phase}`);
  return state;
}

describe('pickWords', () => {
  const POOL = ['いぬ', 'ねこ', 'さる', 'くも', 'そら'];

  it('ことばの集まりから重ならずに count 個を選ぶ', () => {
    const words = pickWords(POOL, 3, () => 0.5);
    expect(words).toHaveLength(3);
    expect(new Set(words).size).toBe(3);
    expect(words.filter((w) => !POOL.includes(w))).toEqual([]);
  });

  it('集まりと同じ数なら全部を出す', () => {
    expect(new Set(pickWords(POOL, POOL.length, () => 0.3))).toEqual(new Set(POOL));
  });

  it('乱数がちがえば順番が変わる', () => {
    const orders = new Set([0, 0.2, 0.4, 0.6, 0.8, 0.99].map((r) => pickWords(POOL, POOL.length, () => r).join(',')));
    expect(orders.size).toBeGreaterThan(1);
  });

  it('乱数が範囲の外（1・負・NaN）でも、集まりの中から重ならずに選ぶ', () => {
    for (const r of [1, -1, Number.NaN]) {
      const words = pickWords(POOL, 3, () => r);
      expect(new Set(words).size).toBe(3);
      expect(words.filter((w) => !POOL.includes(w))).toEqual([]);
    }
  });

  it('集まりを変えない', () => {
    const pool = [...POOL];
    pickWords(pool, 3, () => 0.1);
    expect(pool).toEqual(POOL);
  });

  it('集まりが count より少ないときは例外を投げる', () => {
    expect(() => pickWords(POOL, 6, Math.random)).toThrow();
    expect(() => pickWords([], 1, Math.random)).toThrow();
  });

  it('集まりに同じことばがあるときは例外を投げる', () => {
    expect(() => pickWords(['いぬ', 'いぬ', 'ねこ'], 2, Math.random)).toThrow();
  });

  it('count が 0・負・整数でないときは例外を投げる', () => {
    for (const count of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => pickWords(POOL, count, Math.random)).toThrow();
    }
  });
});

describe('startGame', () => {
  it('ことばがないときは例外を投げる', () => {
    expect(() => startGame([])).toThrow();
  });

  it('お題にできないことば（カタカナ・空）があるときは例外を投げる', () => {
    expect(() => startGame(['いぬ', 'ネコ'])).toThrow();
    expect(() => startGame(['いぬ', ''])).toThrow();
  });

  it('じゅんびの画面から始まる', () => {
    expect(startGame(['いぬ']).phase).toBe('ready');
  });
});

describe('じゅんびの画面', () => {
  it('スペースキーで 1 つめのことばが出て、その時刻から時間を計る', () => {
    const state = typing(press(startGame(['いぬ', 'ねこ']), SPACE, 60_000));
    expect(state.index).toBe(0);
    expect(state.startedAt).toBe(60_000);
    expect(state.correct).toBe(0);
    expect(state.misses).toBe(0);
  });

  it('スペースキー以外の文字のキー・Enter・数えないキーでは始まらない', () => {
    const ready = startGame(['いぬ']);
    for (const input of [letter('a'), key('1', 'Digit1'), key('Enter', 'Enter'), key('Shift', 'ShiftLeft'), key(' ', 'Space', { repeat: true })]) {
      expect(press(ready, input)).toBe(ready);
    }
  });

  it('じゅんびの画面で待った時間は時間に入らない', () => {
    let state = press(startGame(['い']), SPACE, 60_000);
    state = typeAll(state, 'i', 90_000);
    if (state.phase !== 'done') throw new Error(state.phase);
    expect(state.elapsedMs).toBe(30_000);
  });
});

describe('ことばを打つ', () => {
  it('直前のキーが合っていたかを lastPress に持つ（始めたばかりは null、ことばが変わっても合っていたまま）', () => {
    const started = typing(press(startGame(['い', 'ねこ']), SPACE));
    expect(started.lastPress).toBeNull();
    const miss = typing(press(started, letter('x')));
    expect(miss.lastPress).toBe('miss');
    const correct = typing(press(miss, letter('i')));
    expect(correct.index).toBe(1);
    expect(correct.lastPress).toBe('correct');
    const inWord = typing(press(correct, letter('n')));
    expect(inWord.lastPress).toBe('correct');
    expect(typing(press(inWord, letter('x'))).lastPress).toBe('miss');
  });

  it('正しいキーで正しく打ったキーの数が 1 増え、ミスの数は変わらない', () => {
    const state = typing(press(press(startGame(['いぬ']), SPACE), letter('i')));
    expect(state.correct).toBe(1);
    expect(state.misses).toBe(0);
  });

  it('ミスのキーでミスの数が 1 増え、ことばと何問めかは変わらない', () => {
    const before = typing(press(startGame(['いぬ', 'ねこ']), SPACE));
    const after = typing(press(before, letter('x')));
    expect(after.misses).toBe(1);
    expect(after.correct).toBe(0);
    expect(after.index).toBe(0);
  });

  it('数えないキー・Enter では何も変わらない', () => {
    const state = typing(press(startGame(['いぬ']), SPACE));
    const actions: KeyAction[] = [{ kind: 'ignore' }, { kind: 'enter' }, { kind: 'escape' }];
    for (const action of actions) expect(pressGameKey(state, action, 0)).toBe(state);
  });

  it('ことばを最後まで打つと、Enter なしで次のことばになる', () => {
    const state = typing(typeAll(press(startGame(['いぬ', 'ねこ']), SPACE), 'inu'));
    expect(state.index).toBe(1);
    expect(state.correct).toBe(3);
    expect(state.judge.kana).toEqual(['ね', 'こ']);
  });

  it('最後のことばを打ち終えると終わり、正しく打ったキーの数とミスの数はゲーム全体の合計になる', () => {
    let state = press(startGame(['いぬ', 'ねこ']), SPACE, 0);
    state = press(state, letter('q'), 1);
    state = typeAll(state, 'inu', 2);
    state = press(state, letter('q'), 3);
    state = typeAll(state, 'neko', 20_000);
    expect(state).toEqual({ phase: 'done', words: ['いぬ', 'ねこ'], correct: 7, misses: 2, elapsedMs: 20_000 });
  });

  it('終わったあとのキーでは何も変わらない', () => {
    const done = typeAll(press(startGame(['い']), SPACE), 'i');
    expect(press(done, letter('i'))).toBe(done);
    expect(press(done, SPACE)).toBe(done);
  });
});

describe('summarizeGame', () => {
  it('正しく打ったキーもミスもないときは、正確さ・速さ・得点が 0', () => {
    expect(summarizeGame({ phase: 'done', words: ['あ'], correct: 0, misses: 0, elapsedMs: 5_000 })).toEqual({
      score: 0,
      accuracy: 0,
      speed: 0,
      misses: 0,
    });
  });
});
