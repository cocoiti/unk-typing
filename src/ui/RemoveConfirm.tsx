// 遊ぶ人を消す確認（docs/spec/players.md「遊ぶ人を消す」）。「けす」を選んだときだけ消す。
import { useEffect, useRef } from 'preact/hooks';
import type { Player } from '../domain/players';
import { Mark } from './Mark';
import { TEXT } from './text';

interface Props {
  readonly player: Player;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

export function RemoveConfirm({ player, onConfirm, onCancel }: Props) {
  const cancel = useRef<HTMLButtonElement>(null);
  // まちがえて Enter を押しても消えないよう、「やめる」を選択の位置にする。
  useEffect(() => {
    cancel.current?.focus();
  }, []);

  return (
    <section class="screen remove" role="alertdialog" aria-labelledby="remove-question" aria-describedby="remove-warning">
      <Mark mark={player.mark} />
      <h2 id="remove-question">{TEXT.remove.question(player.nickname)}</h2>
      <p id="remove-warning" class="warning">
        {TEXT.remove.warning}
      </p>
      <div class="actions">
        <button type="button" class="danger" onClick={onConfirm}>
          {TEXT.remove.confirm}
        </button>
        <button type="button" ref={cancel} onClick={onCancel}>
          {TEXT.cancel}
        </button>
      </div>
    </section>
  );
}
