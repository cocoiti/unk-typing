// 遊ぶ人の登録・選択・変更・削除の決まり（docs/spec/players.md）。
// 状態を受け取り、新しい状態を返す純粋な関数だけでできている。保存は src/storage/players.ts が行う。
import type { MarkId } from './marks';

export const MAX_PLAYERS = 6;
export const NICKNAME_MAX_LENGTH = 8;

export interface Player {
  /** 登録の順に 1 から振る番号。消したあとも再利用しない（PLAYER-27）。 */
  readonly id: number;
  readonly nickname: string;
  readonly mark: MarkId;
}

export interface PlayersState {
  /** 登録した順。 */
  readonly players: readonly Player[];
  /** 前回この端末で最後に選ばれていた遊ぶ人。 */
  readonly lastSelectedId: number | null;
  /** 次につくる遊ぶ人の id。 */
  readonly nextId: number;
}

export const NO_PLAYERS: PlayersState = { players: [], lastSelectedId: null, nextId: 1 };

export type NicknameError = 'empty' | 'tooLong' | 'duplicate';
export type PlayerError = NicknameError | 'full' | 'notFound';

export type PlayerChange =
  | { readonly ok: true; readonly state: PlayersState; readonly player: Player }
  | { readonly ok: false; readonly error: PlayerError };

/** 判定と保存に使うニックネーム。合成済みの形にそろえ、前後の空白（全角の空白もふくむ）を取りのぞく。 */
export function normalizeNickname(input: string): string {
  return input.normalize('NFC').trim();
}

/** ニックネームの文字数（コードポイントの数）。 */
function nicknameLength(nickname: string): number {
  return Array.from(nickname).length;
}

/**
 * 入力されたニックネームを決まり（空でない・8 文字まで・ほかの遊ぶ人と同じでない）で確かめる。
 * selfId はニックネームを変えるときの本人。本人の今のニックネームとは同じでよい。
 */
export function checkNickname(
  input: string,
  players: readonly Player[],
  selfId: number | null = null,
): { readonly ok: true; readonly nickname: string } | { readonly ok: false; readonly error: NicknameError } {
  const nickname = normalizeNickname(input);
  if (nickname === '') return { ok: false, error: 'empty' };
  if (nicknameLength(nickname) > NICKNAME_MAX_LENGTH) return { ok: false, error: 'tooLong' };
  if (players.some((p) => p.id !== selfId && p.nickname === nickname)) return { ok: false, error: 'duplicate' };
  return { ok: true, nickname };
}

export function canCreatePlayer(state: PlayersState): boolean {
  return state.players.length < MAX_PLAYERS;
}

/** 遊ぶ人をつくる。つくった人が今の遊ぶ人（最後に選ばれた人）になる。 */
export function createPlayer(state: PlayersState, nicknameInput: string, mark: MarkId): PlayerChange {
  if (!canCreatePlayer(state)) return { ok: false, error: 'full' };
  const checked = checkNickname(nicknameInput, state.players);
  if (!checked.ok) return checked;
  const player: Player = { id: state.nextId, nickname: checked.nickname, mark };
  return {
    ok: true,
    player,
    state: { players: [...state.players, player], lastSelectedId: player.id, nextId: state.nextId + 1 },
  };
}

/** 遊ぶ人のニックネームと目じるしを変える。id と並びの位置は変わらない。 */
export function updatePlayer(state: PlayersState, id: number, nicknameInput: string, mark: MarkId): PlayerChange {
  if (!state.players.some((p) => p.id === id)) return { ok: false, error: 'notFound' };
  const checked = checkNickname(nicknameInput, state.players, id);
  if (!checked.ok) return checked;
  const player: Player = { id, nickname: checked.nickname, mark };
  return { ok: true, player, state: { ...state, players: state.players.map((p) => (p.id === id ? player : p)) } };
}

/** 遊ぶ人を選ぶ。選んだ人が最後に選ばれた人になる。 */
export function selectPlayer(state: PlayersState, id: number): PlayerChange {
  const player = state.players.find((p) => p.id === id);
  if (!player) return { ok: false, error: 'notFound' };
  return { ok: true, player, state: { ...state, lastSelectedId: id } };
}

/** 遊ぶ人を消す。最後に選ばれていた人なら、最後に選ばれた人はいなくなる。 */
export function removePlayer(state: PlayersState, id: number): PlayerChange {
  const player = state.players.find((p) => p.id === id);
  if (!player) return { ok: false, error: 'notFound' };
  return {
    ok: true,
    player,
    state: {
      ...state,
      players: state.players.filter((p) => p.id !== id),
      lastSelectedId: state.lastSelectedId === id ? null : state.lastSelectedId,
    },
  };
}

/** えらぶ画面で最初に選択の位置にある遊ぶ人。最後に選ばれた人がいなければ一覧の先頭。 */
export function initialFocusId(state: PlayersState): number | null {
  const last = state.players.find((p) => p.id === state.lastSelectedId);
  return last ? last.id : (state.players[0]?.id ?? null);
}
