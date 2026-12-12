// 遊ぶ人の保存（docs/spec/players.md「保存」、読めないときは records.md「保存できないとき」）。
// 形式は docs/adr/2026-12-12-local-storage-format.md。読めない値は、遊ぶ人が 1 人もいないとして扱う。
import { isMarkId } from '../domain/marks';
import { checkNickname, MAX_PLAYERS, NO_PLAYERS, removePlayer, type Player, type PlayerChange, type PlayersState } from '../domain/players';
import type { KeyValueStore } from './kv';
import { isPlainObject, parseJson } from './parse';
import { deletePlayerRecords, keepRecordsOf } from './records';

export const PLAYERS_KEY = 'unk-typing:v1:players';

function isId(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 1;
}

/** 保存の中身を読む。形がちがう・決まりに合わないところが 1 つでもあれば null。 */
function parsePlayers(raw: string): PlayersState | null {
  const value = parseJson(raw);
  if (!isPlainObject(value)) return null;
  const { players, lastSelectedId, nextId } = value;
  if (!Array.isArray(players) || players.length > MAX_PLAYERS || !isId(nextId)) return null;
  if (lastSelectedId !== null && !isId(lastSelectedId)) return null;
  const parsed: Player[] = [];
  for (const item of players) {
    if (!isPlainObject(item)) return null;
    const { id, nickname, mark } = item;
    if (!isId(id) || typeof nickname !== 'string' || !isMarkId(mark)) return null;
    if (parsed.some((p) => p.id === id)) return null;
    const checked = checkNickname(nickname, parsed);
    if (!checked.ok || checked.nickname !== nickname) return null;
    parsed.push({ id, nickname, mark });
  }
  const maxId = Math.max(0, ...parsed.map((p) => p.id));
  return {
    players: parsed,
    lastSelectedId: parsed.some((p) => p.id === lastSelectedId) ? lastSelectedId : null,
    nextId: Math.max(nextId, maxId + 1),
  };
}

/** 保存されている遊ぶ人。まだない・読めないときは 1 人もいない状態。 */
export function loadPlayers(store: KeyValueStore): PlayersState {
  const raw = store.get(PLAYERS_KEY);
  if (raw === null) return NO_PLAYERS;
  return parsePlayers(raw) ?? NO_PLAYERS;
}

function savePlayers(store: KeyValueStore, state: PlayersState): void {
  store.set(PLAYERS_KEY, JSON.stringify(state));
}

/** サイトを開いたときに読む。持ち主のいない記録（遊ぶ人の情報が読めなかったときの記録もふくむ）はここで消す。 */
export function openPlayers(store: KeyValueStore): PlayersState {
  const state = loadPlayers(store);
  keepRecordsOf(
    store,
    state.players.map((p) => p.id),
  );
  return state;
}

/** 保存されている今の状態に change をあてはめ、決まりに合えば保存する。合わなければ何も書かない。 */
export function changePlayers(store: KeyValueStore, change: (state: PlayersState) => PlayerChange): PlayerChange {
  const result = change(loadPlayers(store));
  if (result.ok) savePlayers(store, result.state);
  return result;
}

/** 遊ぶ人を消し、その人の記録もいっしょに消す。 */
export function deletePlayer(store: KeyValueStore, id: number): PlayerChange {
  const result = changePlayers(store, (state) => removePlayer(state, id));
  if (result.ok) deletePlayerRecords(store, id);
  return result;
}
