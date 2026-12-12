// えらぶ画面（docs/spec/players.md「遊ぶ人をえらぶ」）。マウス・タッチでも、矢印キーと Enter でも選べる。
import { useEffect, useRef } from 'preact/hooks';
import { canCreatePlayer, initialFocusId, type PlayersState } from '../domain/players';
import { moveIndex } from './list-navigation';
import { Mark } from './Mark';
import { TEXT } from './text';

interface Props {
  readonly state: PlayersState;
  readonly onChoose: (id: number) => void;
  readonly onEdit: (id: number) => void;
  readonly onRemove: (id: number) => void;
  readonly onCreate: () => void;
}

export function SelectScreen({ state, onChoose, onEdit, onRemove, onCreate }: Props) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const { players } = state;

  // 開いたとき、前回最後に選ばれた人（いなければ先頭）を選択の位置にする。
  const focusId = initialFocusId(state);
  useEffect(() => {
    buttons.current[players.findIndex((p) => p.id === focusId)]?.focus();
  }, [players, focusId]);

  return (
    <section class="screen select">
      <h2>{TEXT.select.title}</h2>
      <ul class="player-list">
        {players.map((player, index) => (
          <li key={player.id} class="player-row">
            <button
              type="button"
              class="player-choice"
              ref={(el) => {
                buttons.current[index] = el;
              }}
              onClick={() => {
                onChoose(player.id);
              }}
              onKeyDown={(event) => {
                const next = moveIndex(event.key, index, players.length);
                if (next === null) return;
                event.preventDefault();
                buttons.current[next]?.focus();
              }}
            >
              <Mark mark={player.mark} />
              <span class="nickname">{player.nickname}</span>
            </button>
            <button
              type="button"
              class="small"
              aria-label={TEXT.select.editLabel(player.nickname)}
              onClick={() => {
                onEdit(player.id);
              }}
            >
              {TEXT.select.edit}
            </button>
            <button
              type="button"
              class="small"
              aria-label={TEXT.select.removeLabel(player.nickname)}
              onClick={() => {
                onRemove(player.id);
              }}
            >
              {TEXT.select.remove}
            </button>
          </li>
        ))}
      </ul>
      {canCreatePlayer(state) && (
        <button type="button" class="primary" onClick={onCreate}>
          {TEXT.select.create}
        </button>
      )}
    </section>
  );
}
