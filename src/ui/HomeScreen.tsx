// ホーム画面（docs/spec/players.md「今の遊ぶ人の表示と切り替え」）。
import type { Player } from '../domain/players';
import { Mark } from './Mark';
import { TEXT } from './text';

interface Props {
  readonly player: Player;
  readonly onSwitchPlayer: () => void;
}

export function HomeScreen({ player, onSwitchPlayer }: Props) {
  return (
    <section class="screen home">
      <div class="current-player">
        <Mark mark={player.mark} />
        <span class="nickname">{player.nickname}</span>
      </div>
      <button type="button" onClick={onSwitchPlayer}>
        {TEXT.home.switchPlayer}
      </button>
    </section>
  );
}
