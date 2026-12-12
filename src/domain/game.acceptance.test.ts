// 受け入れテスト: docs/spec/game.md の GAME-*（規則の部分）。公開された関数（pickWords・startGame・pressGameKey・summarizeGame など）だけを使う。
// 画面の操作で確かめるもの（GAME-1〜10・16・17・21〜27）は E2E にある。
import { describe, expect, it } from 'vitest';
import { GAME_STAGES, gameStageOf } from '../data/stages';
import { type GameState, pickWords, pressGameKey, startGame, summarizeGame } from './game';
import { classifyKey, type KeyInput } from './key';
import { guide } from './romaji';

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

function key(k: string, code: string): KeyInput {
  return { key: k, code, ctrlKey: false, altKey: false, metaKey: false, repeat: false };
}

function input(ch: string): KeyInput {
  if (ch === ' ') return key(' ', 'Space');
  if (ch === '-') return key('-', 'Minus');
  return key(ch, `Key${ch.toUpperCase()}`);
}

function press(state: GameState, ch: string, now = 0): GameState {
  return pressGameKey(state, classifyKey(input(ch)), now);
}

/** じゅんびの画面からスペースキーで始め、出たことばをガイドのとおりに最後まで打つ。出たことばを順に返す。 */
function playThrough(words: readonly string[]): { shown: string[]; state: GameState } {
  let state = press(startGame(words), ' ');
  const shown: string[] = [];
  while (state.phase === 'typing') {
    const word = state.words[state.index] ?? '';
    shown.push(word);
    const index = state.index;
    while (state.phase === 'typing' && state.index === index) {
      const next = guide(state.judge).find((part) => !part.done)?.text.charAt(0);
      if (next === undefined) throw new Error(`ガイドに次の文字がない: ${word}`);
      state = press(state, next);
    }
  }
  return { shown, state };
}

const SEEDS = Array.from({ length: 100 }, (_, i) => i + 1);

describe('GAME 受け入れ条件（出題）', () => {
  it('GAME-11: ステージ 1 を最初から最後まで打つと、ことばは 20 回出て、どれもひらがな 1 文字で、同じ文字は 2 回出ない', () => {
    const stage = gameStageOf(1);
    for (const seed of SEEDS) {
      const { shown, state } = playThrough(pickWords(stage.words, stage.count, seeded(seed)));
      expect(state.phase).toBe('done');
      expect(shown).toHaveLength(20);
      for (const word of shown) expect(word).toMatch(/^[ぁ-ん]$/u);
      expect(new Set(shown).size).toBe(20);
    }
  });

  it('GAME-12: ステージ 2〜7 を最初から最後まで打つと、ことばは 10 回出て、同じことばは 2 回出ない', () => {
    for (const stage of GAME_STAGES.filter((s) => s.number >= 2)) {
      for (const seed of SEEDS) {
        const { shown, state } = playThrough(pickWords(stage.words, stage.count, seeded(seed)));
        expect(state.phase).toBe('done');
        expect(shown).toHaveLength(10);
        expect(new Set(shown).size).toBe(10);
        expect(shown.filter((word) => !stage.words.includes(word))).toEqual([]);
      }
    }
  });
});

describe('GAME 受け入れ条件（結果の計算）', () => {
  function result(elapsedMs: number, correct: number, misses: number) {
    return summarizeGame({ phase: 'done', words: ['あ'], correct, misses, elapsedMs });
  }

  it('GAME-18: 30 秒・正しく打ったキー 60・ミス 0 → 速さ 120、正確さ 100%、得点 120', () => {
    expect(result(30_000, 60, 0)).toEqual({ speed: 120, accuracy: 100, score: 120, misses: 0 });
  });

  it('GAME-19: 30 秒・正しく打ったキー 60・ミス 3 → 速さ 120、正確さ 95%、得点 114', () => {
    expect(result(30_000, 60, 3)).toEqual({ speed: 120, accuracy: 95, score: 114, misses: 3 });
  });

  it('GAME-20: 45 秒・正しく打ったキー 50・ミス 10 → 速さ 66、正確さ 83%、得点 54', () => {
    expect(result(45_000, 50, 10)).toEqual({ speed: 66, accuracy: 83, score: 54, misses: 10 });
  });

  it('GAME-7-1: 1 秒たたずに・正しく打ったキー 10・ミス 0 → 時間は 1 秒として、速さ 600、正確さ 100%、得点 600', () => {
    // 1 つめのことばが出てから 400 ミリ秒で、10 キーのことばを打ち終える。
    let state = press(startGame(['かきくけこ']), ' ', 1_000);
    for (const ch of 'kakikukeko') state = press(state, ch, 1_400);
    if (state.phase !== 'done') throw new Error(`done ではなく ${state.phase}`);
    expect(state.elapsedMs).toBe(400);
    expect(summarizeGame(state)).toEqual({ speed: 600, accuracy: 100, score: 600, misses: 0 });
  });
});
