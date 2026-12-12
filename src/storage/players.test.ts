import { describe, expect, it } from 'vitest';
import { FIRST_MARK } from '../domain/marks';
import { createPlayer, NO_PLAYERS, selectPlayer, updatePlayer } from '../domain/players';
import type { GameResult } from '../domain/records';
import { createKeyValueStore, type KeyValueStore } from './kv';
import { changePlayers, deletePlayer, loadPlayers, openPlayers, PLAYERS_KEY } from './players';
import { loadPlayerRecords, RECORDS_KEY, saveStageResult } from './records';
import { FakeStorage } from './testing';

function result(score: number): GameResult {
  return { score, accuracy: 100, speed: score, playedAt: new Date().toISOString() };
}

function setup() {
  const backend = new FakeStorage();
  return { backend, store: createKeyValueStore(backend) };
}

function create(store: KeyValueStore, nickname: string, mark = FIRST_MARK): number {
  const change = changePlayers(store, (state) => createPlayer(state, nickname, mark));
  if (!change.ok) throw new Error(change.error);
  return change.player.id;
}

describe('遊ぶ人の保存（players.md「保存」）', () => {
  it('登録した遊ぶ人と最後に選ばれた人は、開き直しても同じニックネーム・目じるし・順番で読める', () => {
    const { backend, store } = setup();
    create(store, 'たろう', 'train');
    create(store, 'はなこ', 'fish');
    changePlayers(store, (state) => selectPlayer(state, 1));
    expect(openPlayers(createKeyValueStore(backend))).toEqual({
      players: [
        { id: 1, nickname: 'たろう', mark: 'train' },
        { id: 2, nickname: 'はなこ', mark: 'fish' },
      ],
      lastSelectedId: 1,
      nextId: 3,
    });
  });

  it('決まりに合わない変更は保存しない', () => {
    const { backend, store } = setup();
    create(store, 'たろう');
    const raw = backend.items.get(PLAYERS_KEY);
    expect(changePlayers(store, (state) => createPlayer(state, ' たろう ', FIRST_MARK))).toEqual({ ok: false, error: 'duplicate' });
    expect(changePlayers(store, (state) => updatePlayer(state, 1, '', FIRST_MARK))).toEqual({ ok: false, error: 'empty' });
    expect(backend.items.get(PLAYERS_KEY)).toBe(raw);
  });

  it('保存が使えなくても、遊ぶ人をつくって選べる', () => {
    const { backend, store } = setup();
    backend.failWrites = true;
    const id = create(store, 'たろう');
    expect(loadPlayers(store).players.map((p) => p.id)).toEqual([id]);
    expect(store.isPersistent()).toBe(false);
    expect(backend.items.size).toBe(0);
  });
});

describe('PLAYER-21: ニックネームと目じるしを変えても記録は変わらない（記録の部分）', () => {
  it('PLAYER-21: 「たろう」を「タロー」と別の目じるしに変えても、記録の保存の中身は変わらない', () => {
    const { backend, store } = setup();
    const id = create(store, 'たろう', 'cat');
    saveStageResult(store, id, 'game-1', result(100));
    const before = backend.items.get(RECORDS_KEY);
    const change = changePlayers(store, (state) => updatePlayer(state, id, 'タロー', 'airplane'));
    expect(change.ok).toBe(true);
    expect(loadPlayers(store).players).toEqual([{ id, nickname: 'タロー', mark: 'airplane' }]);
    expect(backend.items.get(RECORDS_KEY)).toBe(before);
  });
});

describe('PLAYER-26: 遊ぶ人を消すと、その人の記録もいっしょに消える', () => {
  it('PLAYER-26: 「たろう」を消すと「たろう」と記録が消え、「はなこ」とその記録は変わらない', () => {
    const { store } = setup();
    const taro = create(store, 'たろう');
    const hanako = create(store, 'はなこ');
    saveStageResult(store, taro, 'game-1', result(100));
    saveStageResult(store, hanako, 'game-2', result(200));
    const hanakoRecords = loadPlayerRecords(store, hanako);
    expect(deletePlayer(store, taro).ok).toBe(true);
    expect(loadPlayers(store).players.map((p) => p.nickname)).toEqual(['はなこ']);
    expect(loadPlayerRecords(store, taro)).toEqual({});
    expect(loadPlayerRecords(store, hanako)).toEqual(hanakoRecords);
  });

  it('PLAYER-26: いない人を消そうとしても、何も消えない', () => {
    const { backend, store } = setup();
    const taro = create(store, 'たろう');
    saveStageResult(store, taro, 'game-1', result(100));
    const snapshot = new Map(backend.items);
    expect(deletePlayer(store, 99)).toEqual({ ok: false, error: 'notFound' });
    expect(backend.items).toEqual(snapshot);
  });
});

describe('PLAYER-27: 消した人と同じニックネームでつくっても、前の記録は出ない', () => {
  it('PLAYER-27: 消したあと「たろう」をつくると登録され、id は再利用されず、記録はない', () => {
    const { store } = setup();
    const before = create(store, 'たろう');
    saveStageResult(store, before, 'game-1', result(100));
    deletePlayer(store, before);
    const after = create(store, 'たろう');
    expect(after).not.toBe(before);
    expect(loadPlayerRecords(store, after)).toEqual({});
  });

  it('PLAYER-27: 最後の 1 人を消しても、次の id は再利用しない', () => {
    const { backend, store } = setup();
    const before = create(store, 'たろう');
    deletePlayer(store, before);
    expect(openPlayers(createKeyValueStore(backend))).toEqual({ ...NO_PLAYERS, nextId: before + 1 });
  });
});

describe('RECORD-24: 保存されている遊ぶ人の情報がこわれているとき', () => {
  const valid = { players: [{ id: 1, nickname: 'たろう', mark: 'cat' }], lastSelectedId: 1, nextId: 2 };

  it.each([
    ['JSON でない', '{'],
    ['null', 'null'],
    ['配列', '[]'],
    ['players が配列でない', JSON.stringify({ ...valid, players: {} })],
    ['7 人いる', JSON.stringify({ ...valid, players: Array.from({ length: 7 }, (_, i) => ({ id: i + 1, nickname: `p${String(i)}`, mark: 'cat' })), nextId: 8 })],
    ['id が 0', JSON.stringify({ ...valid, players: [{ id: 0, nickname: 'たろう', mark: 'cat' }] })],
    ['id が小数', JSON.stringify({ ...valid, players: [{ id: 1.5, nickname: 'たろう', mark: 'cat' }] })],
    ['id が同じ人がいる', JSON.stringify({ ...valid, players: [valid.players[0], { id: 1, nickname: 'はなこ', mark: 'cat' }] })],
    ['ニックネームが同じ人がいる', JSON.stringify({ ...valid, players: [valid.players[0], { id: 2, nickname: 'たろう', mark: 'cat' }], nextId: 3 })],
    ['ニックネームが空', JSON.stringify({ ...valid, players: [{ id: 1, nickname: ' ', mark: 'cat' }] })],
    ['ニックネームが 9 文字', JSON.stringify({ ...valid, players: [{ id: 1, nickname: 'あいうえおかきくけ', mark: 'cat' }] })],
    ['ニックネームの前後に空白', JSON.stringify({ ...valid, players: [{ id: 1, nickname: ' たろう', mark: 'cat' }] })],
    ['知らない目じるし', JSON.stringify({ ...valid, players: [{ id: 1, nickname: 'たろう', mark: 'dragon' }] })],
    ['nextId がない', JSON.stringify({ players: valid.players, lastSelectedId: 1 })],
    ['lastSelectedId が文字', JSON.stringify({ ...valid, lastSelectedId: '1' })],
  ])('RECORD-24: %s ときは、遊ぶ人が 1 人もいないとして読み、持ち主のいない記録を消す', (_, raw) => {
    const { backend, store } = setup();
    saveStageResult(store, 1, 'game-1', result(100));
    backend.items.set(PLAYERS_KEY, raw);
    expect(openPlayers(store)).toEqual(NO_PLAYERS);
    expect(backend.items.has(RECORDS_KEY)).toBe(false);
  });

  it('RECORD-24: こわれたあとにつくった遊ぶ人は、前の記録を持たない', () => {
    const { backend, store } = setup();
    saveStageResult(store, 1, 'game-1', result(100));
    backend.items.set(PLAYERS_KEY, '{');
    openPlayers(store);
    const id = create(store, 'たろう');
    expect(loadPlayerRecords(store, id)).toEqual({});
  });

  it('いない人を指す lastSelectedId は、最後に選ばれた人なしとして読み、nextId は今いる人より大きくする', () => {
    const { backend, store } = setup();
    backend.items.set(PLAYERS_KEY, JSON.stringify({ ...valid, lastSelectedId: 7, nextId: 1 }));
    expect(loadPlayers(store)).toEqual({ ...valid, lastSelectedId: null, nextId: 2 });
  });

  it('保存の中身が正しいときは、持ち主のいる記録を消さない', () => {
    const { backend, store } = setup();
    backend.items.set(PLAYERS_KEY, JSON.stringify(valid));
    saveStageResult(store, 1, 'game-1', result(100));
    saveStageResult(store, 2, 'game-1', result(100));
    expect(openPlayers(store)).toEqual(valid);
    expect(loadPlayerRecords(store, 1)['game-1']?.best).toEqual(expect.objectContaining({ score: 100 }));
    expect(loadPlayerRecords(store, 2)).toEqual({});
  });
});
