import { describe, expect, it } from 'vitest';
import { FIRST_MARK, MARK_IDS } from './marks';
import {
  canCreatePlayer,
  checkNickname,
  createPlayer,
  initialFocusId,
  MAX_PLAYERS,
  NO_PLAYERS,
  type PlayerChange,
  type PlayersState,
  removePlayer,
  selectPlayer,
  updatePlayer,
} from './players';

function ok(change: PlayerChange): PlayersState {
  if (!change.ok) throw new Error(`失敗した: ${change.error}`);
  return change.state;
}

function withPlayers(...nicknames: string[]): PlayersState {
  return nicknames.reduce((state, nickname) => ok(createPlayer(state, nickname, FIRST_MARK)), NO_PLAYERS);
}

describe('ニックネームの決まり（players.md「遊ぶ人をつくる」）', () => {
  it.each([
    ['', 'empty'],
    ['   ', 'empty'],
    ['　　', 'empty'],
    ['あいうえおかきくけ', 'tooLong'],
    ['abcdefghi', 'tooLong'],
  ] as const)('%j は登録できない（%s）', (input, error) => {
    expect(checkNickname(input, [])).toEqual({ ok: false, error });
  });

  it('前後の空白を取りのぞいてから数え、8 文字ちょうどは登録できる', () => {
    expect(checkNickname('  あいうえおかきく  ', [])).toEqual({ ok: true, nickname: 'あいうえおかきく' });
  });

  it('濁点を分けて書いた字も 1 文字と数え、合成した形で残す', () => {
    const decomposed = 'が'.repeat(8);
    expect(checkNickname(decomposed, [])).toEqual({ ok: true, nickname: 'が'.repeat(8) });
  });

  it('前後の空白・濁点の書き方がちがっても、同じニックネームとして登録できない', () => {
    const players = withPlayers('たろう', 'がく').players;
    expect(checkNickname('たろう', players)).toEqual({ ok: false, error: 'duplicate' });
    expect(checkNickname(' たろう ', players)).toEqual({ ok: false, error: 'duplicate' });
    expect(checkNickname('がく', players)).toEqual({ ok: false, error: 'duplicate' });
  });
});

describe('遊ぶ人をつくる（players.md「遊ぶ人をつくる」）', () => {
  it('つくった人は登録した順の最後に入り、今の遊ぶ人になる', () => {
    const state = withPlayers('たろう', 'はなこ');
    expect(state.players.map((p) => p.nickname)).toEqual(['たろう', 'はなこ']);
    expect(state.lastSelectedId).toBe(state.players[1]?.id);
  });

  it('ほかの遊ぶ人と同じ目じるしでつくれる', () => {
    const state = ok(createPlayer(withPlayers('たろう'), 'はなこ', FIRST_MARK));
    expect(state.players.map((p) => p.mark)).toEqual([FIRST_MARK, FIRST_MARK]);
  });

  it('決まりに合わないニックネームでは、何もつくらず理由を返す', () => {
    expect(createPlayer(withPlayers('たろう'), ' たろう ', 'train')).toEqual({ ok: false, error: 'duplicate' });
    expect(createPlayer(NO_PLAYERS, '', 'train')).toEqual({ ok: false, error: 'empty' });
  });

  it(`${String(MAX_PLAYERS)} 人いるときは、つくれない`, () => {
    const five = withPlayers('a', 'b', 'c', 'd', 'e');
    expect(canCreatePlayer(five)).toBe(true);
    const six = ok(createPlayer(five, 'f', FIRST_MARK));
    expect(canCreatePlayer(six)).toBe(false);
    expect(createPlayer(six, 'g', FIRST_MARK)).toEqual({ ok: false, error: 'full' });
  });

  it('消した人の id は、あたらしくつくった人に使わない', () => {
    const state = withPlayers('たろう');
    const removed = ok(removePlayer(state, 1));
    const again = ok(createPlayer(removed, 'たろう', FIRST_MARK));
    expect(again.players).toEqual([{ id: 2, nickname: 'たろう', mark: FIRST_MARK }]);
  });
});

describe('ニックネーム・目じるしを変える（players.md「ニックネーム・目じるしを変える」）', () => {
  it('自分の今のニックネームのまま、目じるしだけを変えられる', () => {
    const state = ok(updatePlayer(withPlayers('たろう', 'はなこ'), 1, 'たろう', 'train'));
    expect(state.players).toEqual([
      { id: 1, nickname: 'たろう', mark: 'train' },
      { id: 2, nickname: 'はなこ', mark: FIRST_MARK },
    ]);
  });

  it('ニックネームを変えても、id と並びの位置と最後に選ばれた人は変わらない', () => {
    const before = withPlayers('たろう', 'はなこ');
    const after = ok(updatePlayer(before, 1, 'タロー', MARK_IDS[3]));
    expect(after.players.map((p) => [p.id, p.nickname])).toEqual([
      [1, 'タロー'],
      [2, 'はなこ'],
    ]);
    expect(after.lastSelectedId).toBe(before.lastSelectedId);
  });

  it.each([
    ['はなこ', 'duplicate'],
    ['  ', 'empty'],
    ['あいうえおかきくけ', 'tooLong'],
  ] as const)('%j には変えられない（%s）', (input, error) => {
    expect(updatePlayer(withPlayers('たろう', 'はなこ'), 1, input, FIRST_MARK)).toEqual({ ok: false, error });
  });

  it('いない人は変えられない', () => {
    expect(updatePlayer(withPlayers('たろう'), 9, 'じろう', FIRST_MARK)).toEqual({ ok: false, error: 'notFound' });
  });
});

describe('遊ぶ人をえらぶ・消す（players.md「遊ぶ人をえらぶ」「遊ぶ人を消す」）', () => {
  it('選んだ人が最後に選ばれた人になり、最初の選択の位置になる', () => {
    const state = ok(selectPlayer(withPlayers('たろう', 'はなこ'), 1));
    expect(state.lastSelectedId).toBe(1);
    expect(initialFocusId(state)).toBe(1);
  });

  it('いない人は選べない', () => {
    expect(selectPlayer(withPlayers('たろう'), 5)).toEqual({ ok: false, error: 'notFound' });
  });

  it('最後に選ばれていた人を消すと、一覧の先頭が最初の選択の位置になる', () => {
    const state = ok(removePlayer(withPlayers('たろう', 'はなこ', 'じろう'), 3));
    expect(state.lastSelectedId).toBeNull();
    expect(initialFocusId(state)).toBe(1);
  });

  it('ほかの人を消しても、最後に選ばれた人は変わらない', () => {
    const state = ok(removePlayer(withPlayers('たろう', 'はなこ'), 1));
    expect(state.players.map((p) => p.nickname)).toEqual(['はなこ']);
    expect(state.lastSelectedId).toBe(2);
  });

  it('いない人は消せない', () => {
    expect(removePlayer(withPlayers('たろう'), 2)).toEqual({ ok: false, error: 'notFound' });
  });

  it('1 人もいないときは、選択の位置にいる人もいない', () => {
    expect(initialFocusId(NO_PLAYERS)).toBeNull();
  });
});
