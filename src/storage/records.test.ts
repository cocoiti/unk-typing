import { describe, expect, it } from 'vitest';
import type { GameResult, LessonResult } from '../domain/records';
import { createKeyValueStore } from './kv';
import { deletePlayerRecords, keepRecordsOf, loadPlayerRecords, RECORDS_KEY, saveStageResult } from './records';
import { FakeStorage } from './testing';

const NOW = Date.now();

function game(score: number, n = 0): GameResult {
  return { score, accuracy: 95, speed: score, playedAt: new Date(NOW + n * 60_000).toISOString() };
}

function lesson(accuracy: number, n = 0): LessonResult {
  return { accuracy, playedAt: new Date(NOW + n * 60_000).toISOString() };
}

function setup() {
  const backend = new FakeStorage();
  return { backend, store: createKeyValueStore(backend) };
}

describe('記録の保存（records.md「記録の保存」）', () => {
  it('保存した記録は、あとから開いた store でも同じ遊ぶ人の記録として読める', () => {
    const { backend, store } = setup();
    const outcome = saveStageResult(store, 1, 'game-1', game(100));
    expect(outcome.firstRecord).toBe(true);
    saveStageResult(store, 1, 'lesson-2', lesson(100));
    const reopened = createKeyValueStore(backend);
    expect(loadPlayerRecords(reopened, 1)).toEqual({
      'game-1': { recent: [game(100)], best: game(100), medal: 'silver' },
      'lesson-2': { recent: [lesson(100)], best: lesson(100), medal: 'gold' },
    });
    expect(loadPlayerRecords(reopened, 2)).toEqual({});
  });

  it('記録は遊ぶ人ごとに分かれ、ほかの人の記録を変えない', () => {
    const { store } = setup();
    saveStageResult(store, 1, 'game-1', game(100));
    const before = loadPlayerRecords(store, 1);
    saveStageResult(store, 2, 'game-1', game(300));
    expect(loadPlayerRecords(store, 1)).toEqual(before);
    expect(loadPlayerRecords(store, 2)['game-1']?.best).toEqual(game(300));
  });

  it('その遊ぶ人の記録だけを消す', () => {
    const { backend, store } = setup();
    saveStageResult(store, 1, 'game-1', game(100));
    saveStageResult(store, 2, 'game-1', game(200));
    const before = loadPlayerRecords(store, 2);
    deletePlayerRecords(store, 1);
    expect(loadPlayerRecords(store, 1)).toEqual({});
    expect(loadPlayerRecords(store, 2)).toEqual(before);
    deletePlayerRecords(store, 2);
    expect(backend.items.has(RECORDS_KEY)).toBe(false);
  });
});

describe('RECORD-21: 保存されている記録がこわれているときは、記録なしとして扱う', () => {
  it.each(['{', 'null', '[]', '"x"', '42', ''])('RECORD-21: records が %j のときは、記録なしが返り、そのまま保存できる', (raw) => {
    const { backend, store } = setup();
    backend.items.set(RECORDS_KEY, raw);
    expect(loadPlayerRecords(store, 1)).toEqual({});
    expect(saveStageResult(store, 1, 'game-1', game(100)).firstRecord).toBe(true);
    expect(loadPlayerRecords(store, 1)['game-1']?.recent).toEqual([game(100)]);
  });

  it('RECORD-21: ステージ 1 つの形がちがうときは、そのステージだけ記録なしになる', () => {
    const { backend, store } = setup();
    saveStageResult(store, 1, 'game-1', game(100));
    saveStageResult(store, 1, 'game-2', game(200));
    const saved = JSON.parse(backend.items.get(RECORDS_KEY) ?? '') as Record<string, Record<string, unknown>>;
    const player = saved['1'] ?? {};
    backend.items.set(RECORDS_KEY, JSON.stringify({ '1': { ...player, 'game-2': { recent: 'x' } } }));
    expect(Object.keys(loadPlayerRecords(store, 1))).toEqual(['game-1']);
  });

  it.each([
    ['得点が負', { recent: [{ ...game(1), score: -1 }], best: game(1), medal: 'bronze' }],
    ['正確さが 100 より大きい', { recent: [{ ...game(1), accuracy: 101 }], best: game(1), medal: 'bronze' }],
    ['正確さが小数', { recent: [{ ...game(1), accuracy: 9.5 }], best: game(1), medal: 'bronze' }],
    ['日時が読めない', { recent: [{ ...game(1), playedAt: 'きのう' }], best: game(1), medal: 'bronze' }],
    ['メダルが知らない値', { recent: [game(1)], best: game(1), medal: 'platinum' }],
    ['ならびが空', { recent: [], best: game(1), medal: 'bronze' }],
    ['ならびが 11 回分', { recent: Array.from({ length: 11 }, () => game(1)), best: game(1), medal: 'bronze' }],
    ['じこベストがない', { recent: [game(1)], medal: 'bronze' }],
    ['ゲームのステージに得点がない', { recent: [lesson(90)], best: lesson(90), medal: 'silver' }],
  ])('RECORD-21: %s ステージは記録なしになる', (_, stage) => {
    const { backend, store } = setup();
    backend.items.set(RECORDS_KEY, JSON.stringify({ '1': { 'game-1': stage, 'lesson-1': { recent: [lesson(80)], best: lesson(80), medal: 'bronze' } } }));
    expect(Object.keys(loadPlayerRecords(store, 1))).toEqual(['lesson-1']);
  });

  it('RECORD-21: 知らないステージと、遊ぶ人の id でないキーは読まない', () => {
    const { backend, store } = setup();
    const stage = { recent: [game(1)], best: game(1), medal: 'bronze' };
    backend.items.set(RECORDS_KEY, JSON.stringify({ '1': { 'game-8': stage }, '01': { 'game-1': stage }, x: { 'game-1': stage } }));
    expect(loadPlayerRecords(store, 1)).toEqual({});
    keepRecordsOf(store, [1]);
    expect(backend.items.has(RECORDS_KEY)).toBe(false);
  });

  it('RECORD-21: きほんの練習のレッスンの記録に余分な得点があっても、正確さと日時だけを読む', () => {
    const { backend, store } = setup();
    backend.items.set(RECORDS_KEY, JSON.stringify({ '1': { 'lesson-1': { recent: [game(5)], best: game(5), medal: 'silver' } } }));
    const { accuracy, playedAt } = game(5);
    expect(loadPlayerRecords(store, 1)['lesson-1']?.best).toEqual({ accuracy, playedAt });
  });
});

describe('持ち主のいない記録（keepRecordsOf）', () => {
  it('残す遊ぶ人の記録はそのままで、保存の中身も書きかえない', () => {
    const { backend, store } = setup();
    saveStageResult(store, 1, 'game-1', game(100));
    const raw = backend.items.get(RECORDS_KEY);
    backend.failWrites = true;
    keepRecordsOf(store, [1, 2]);
    expect(store.isPersistent()).toBe(true);
    expect(backend.items.get(RECORDS_KEY)).toBe(raw);
  });

  it('記録がまだないときは何も書かない', () => {
    const { backend, store } = setup();
    keepRecordsOf(store, []);
    expect(backend.items.size).toBe(0);
  });
});
