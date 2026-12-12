// 受け入れテスト: docs/spec/records.md の RECORD-*、docs/spec/players.md の PLAYER-26・27 のうち保存の層の部分。
// 公開された関数（saveStageResult・loadPlayerRecords・changePlayers・deletePlayer・openPlayers など）だけを使う。
import { describe, expect, it } from 'vitest';
import { createPlayer } from '../domain/players';
import type { GameResult, LessonResult } from '../domain/records';
import { createKeyValueStore } from './kv';
import { changePlayers, deletePlayer, loadPlayers, openPlayers, PLAYERS_KEY } from './players';
import { loadPlayerRecords, RECORDS_KEY, saveStageResult } from './records';
import { FakeStorage } from './testing';

function setup() {
  const backend = new FakeStorage();
  return { backend, store: createKeyValueStore(backend) };
}

let tick = 0;
function game(score: number, accuracy = 100): GameResult {
  tick += 1;
  return { score, accuracy, speed: 10, playedAt: new Date(Date.UTC(2026, 0, 1, 0, 0, tick)).toISOString() };
}

describe('RECORD 受け入れ条件（規則の部分）', () => {
  it('RECORD-4: 11 回終えると新しいほうから 10 回分が古い順に残る', () => {
    const { store } = setup();
    for (let i = 1; i <= 11; i++) saveStageResult(store, 1, 'game-1', game(i * 10));
    const record = loadPlayerRecords(store, 1)['game-1'];
    expect(record?.recent.map((r) => r.score)).toEqual([20, 30, 40, 50, 60, 70, 80, 90, 100, 110]);
  });

  it('RECORD-5: 10 回より前になったじこベストもそのまま残る', () => {
    const { store } = setup();
    saveStageResult(store, 1, 'game-1', game(999));
    for (let i = 0; i < 10; i++) saveStageResult(store, 1, 'game-1', game(10 + i));
    const record = loadPlayerRecords(store, 1)['game-1'];
    expect(record?.recent.some((r) => r.score === 999)).toBe(false);
    expect(record?.best.score).toBe(999);
  });

  it('RECORD-7: じこベストより高い得点ならこうしんされ、じこベストが今回の結果になる', () => {
    const { store } = setup();
    saveStageResult(store, 1, 'game-1', game(100));
    const better = game(101);
    const outcome = saveStageResult(store, 1, 'game-1', better);
    expect(outcome.bestUpdated).toBe(true);
    expect(loadPlayerRecords(store, 1)['game-1']?.best).toEqual(better);
  });

  it('RECORD-8: 同じか低い得点ならこうしんされず、じこベストは変わらない', () => {
    const { store } = setup();
    const first = game(100);
    saveStageResult(store, 1, 'game-1', first);
    expect(saveStageResult(store, 1, 'game-1', game(100)).bestUpdated).toBe(false);
    expect(saveStageResult(store, 1, 'game-1', game(50)).bestUpdated).toBe(false);
    expect(loadPlayerRecords(store, 1)['game-1']?.best).toEqual(first);
  });

  it('RECORD-11: 正確さ 90% 未満はどう（0 と 89 でも）', () => {
    for (const accuracy of [0, 89]) {
      const { store } = setup();
      saveStageResult(store, 1, 'game-1', game(10, accuracy));
      expect(loadPlayerRecords(store, 1)['game-1']?.medal).toBe('bronze');
    }
  });

  it('RECORD-12: 正確さ 90% 以上 100% 未満はぎん', () => {
    for (const accuracy of [90, 99]) {
      const { store } = setup();
      saveStageResult(store, 1, 'game-1', game(10, accuracy));
      expect(loadPlayerRecords(store, 1)['game-1']?.medal).toBe('silver');
    }
  });

  it('RECORD-13: 正確さ 100% はきん（レッスンも）', () => {
    const { store } = setup();
    saveStageResult(store, 1, 'game-1', game(10, 100));
    const lesson: LessonResult = { accuracy: 100, playedAt: new Date(Date.UTC(2026, 0, 2)).toISOString() };
    saveStageResult(store, 1, 'lesson-1', lesson);
    expect(loadPlayerRecords(store, 1)['game-1']?.medal).toBe('gold');
    expect(loadPlayerRecords(store, 1)['lesson-1']?.medal).toBe('gold');
  });

  it('RECORD-14: きんを持っているステージを 90% 未満で終えても、きんのまま', () => {
    const { store } = setup();
    saveStageResult(store, 1, 'game-1', game(10, 100));
    const outcome = saveStageResult(store, 1, 'game-1', game(5, 50));
    expect(outcome.medalUp).toBe(false);
    expect(loadPlayerRecords(store, 1)['game-1']?.medal).toBe('gold');
  });
});

describe('RECORD-20: 保存が使えないとき', () => {
  it('setItem が例外を投げてもエラーにならず、メモリに切りかわって読み書きは続けられる', () => {
    const { backend, store } = setup();
    backend.failWrites = true;
    const r = game(70);
    expect(() => saveStageResult(store, 1, 'game-1', r)).not.toThrow();
    expect(store.isPersistent()).toBe(false);
    expect(loadPlayerRecords(store, 1)['game-1']?.best).toEqual(r);
    expect(() => saveStageResult(store, 1, 'game-1', game(80))).not.toThrow();
    expect(loadPlayerRecords(store, 1)['game-1']?.recent).toHaveLength(2);
  });

  it('保存が最初から使えない（backend なし）ときも遊ぶ人をつくれて記録が読み書きできる', () => {
    const store = createKeyValueStore(null);
    expect(store.isPersistent()).toBe(false);
    const change = changePlayers(store, (s) => createPlayer(s, 'たろう', 'cat'));
    expect(change.ok).toBe(true);
    expect(loadPlayers(store).players.map((p) => p.nickname)).toEqual(['たろう']);
  });

  it('保存が正常なら isPersistent() は true', () => {
    expect(setup().store.isPersistent()).toBe(true);
  });
});

describe('RECORD-21: こわれた記録', () => {
  it('こわれた records を読んでも例外にならず、記録なしが返る', () => {
    for (const raw of ['{broken', '[]', 'null', '"x"', '123']) {
      const { backend, store } = setup();
      backend.items.set(RECORDS_KEY, raw);
      expect(() => loadPlayerRecords(store, 1)).not.toThrow();
      expect(loadPlayerRecords(store, 1)).toEqual({});
    }
  });

  it('ステージ 1 つの形ちがいは、そのステージだけ記録なしになる', () => {
    const { backend, store } = setup();
    const ok = game(10);
    backend.items.set(
      RECORDS_KEY,
      JSON.stringify({ '1': { 'game-1': { recent: [ok], best: ok, medal: 'gold' }, 'game-2': { recent: 'x', best: 1, medal: 'nope' } } }),
    );
    const records = loadPlayerRecords(store, 1);
    expect(records['game-1']?.best).toEqual(ok);
    expect(records['game-2']).toBeUndefined();
  });

  it('こわれた記録のあとも、続けて遊んで保存できる', () => {
    const { backend, store } = setup();
    backend.items.set(RECORDS_KEY, '{broken');
    saveStageResult(store, 1, 'game-1', game(10));
    expect(loadPlayerRecords(store, 1)['game-1']?.recent).toHaveLength(1);
  });
});

describe('RECORD-24: こわれた遊ぶ人の情報', () => {
  it('こわれた players を開くと遊ぶ人は 1 人もいない状態で、例外にならない', () => {
    for (const raw of ['{broken', '[]', '{"players":"x"}', '{"players":[{"id":1,"nickname":"","mark":"cat"}],"lastSelectedId":null,"nextId":2}']) {
      const { backend, store } = setup();
      backend.items.set(PLAYERS_KEY, raw);
      expect(() => openPlayers(store)).not.toThrow();
      expect(openPlayers(store).players).toEqual([]);
    }
  });

  it('持ち主のいない記録は、開いたときに消える', () => {
    const { backend, store } = setup();
    backend.items.set(PLAYERS_KEY, '{broken');
    saveStageResult(store, 1, 'game-1', game(10));
    openPlayers(store);
    expect(loadPlayerRecords(store, 1)).toEqual({});
  });
});

describe('PLAYER-26・27: 消すときの記録（保存の層）', () => {
  function twoPlayers() {
    const s = setup();
    for (const [name, mark] of [['たろう', 'cat'], ['はなこ', 'fish']] as const) {
      const change = changePlayers(s.store, (state) => createPlayer(state, name, mark));
      expect(change.ok).toBe(true);
    }
    const [taro, hanako] = loadPlayers(s.store).players;
    if (!taro || !hanako) throw new Error('登録できていない');
    return { ...s, taro, hanako };
  }

  it('PLAYER-26: 「たろう」を消しても「はなこ」とその記録は変わらない', () => {
    const { store, taro, hanako } = twoPlayers();
    saveStageResult(store, taro.id, 'game-1', game(10));
    saveStageResult(store, hanako.id, 'game-1', game(20));
    const before = loadPlayerRecords(store, hanako.id);
    expect(deletePlayer(store, taro.id).ok).toBe(true);
    expect(loadPlayers(store).players).toEqual([hanako]);
    expect(loadPlayerRecords(store, hanako.id)).toEqual(before);
    expect(loadPlayerRecords(store, taro.id)).toEqual({});
  });

  it('PLAYER-27: 消したあと同じニックネームでつくっても、消す前の記録は出ない（id を再利用しない）', () => {
    const { store, taro } = twoPlayers();
    saveStageResult(store, taro.id, 'game-1', game(10));
    deletePlayer(store, taro.id);
    const change = changePlayers(store, (state) => createPlayer(state, 'たろう', 'cat'));
    expect(change.ok).toBe(true);
    const again = loadPlayers(store).players.find((p) => p.nickname === 'たろう');
    expect(again).toBeDefined();
    expect(again?.id).not.toBe(taro.id);
    expect(loadPlayerRecords(store, again?.id ?? -1)).toEqual({});
  });
});
