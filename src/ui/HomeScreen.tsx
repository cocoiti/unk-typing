// ホーム画面（docs/spec/players.md「今の遊ぶ人の表示と切り替え」）。
import type { Player } from '../domain/players';
import { Mark } from './Mark';
import { TEXT } from './text';

interface Props {
  readonly player: Player;
  readonly onOpen: (target: 'lessons' | 'games' | 'records') => void;
  readonly onSwitchPlayer: () => void;
}

export function HomeScreen({ player, onOpen, onSwitchPlayer }: Props) {
  return (
    <section class="screen home">
      <div class="current-player">
        <Mark mark={player.mark} />
        <span class="nickname">{player.nickname}</span>
      </div>
      {(['lessons', 'games', 'records'] as const).map((target) => (
        <button
          type="button"
          key={target}
          onClick={() => {
            onOpen(target);
          }}
        >
          {TEXT.home[target]}
        </button>
      ))}
      <button type="button" onClick={onSwitchPlayer}>
        {TEXT.home.switchPlayer}
      </button>
    </section>
  );
}
