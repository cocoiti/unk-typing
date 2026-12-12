// ゲームのステージの一覧（docs/spec/game.md「ステージの一覧」）。どのステージも最初から選べる。マウス・タッチでも、矢印キーと Enter でも選べる。
import { useEffect, useRef } from 'preact/hooks';
import { GAME_STAGES, type GameStageNumber } from '../data/stages';
import type { PlayerRecords } from '../storage/records';
import { moveIndex } from './list-navigation';
import { MedalBadge } from './MedalBadge';
import { compareText } from './record-format';
import { TEXT } from './text';

interface Props {
  /** 今の遊ぶ人の記録。記録のあるステージに、持っているメダルとじこベストの得点を付ける。 */
  readonly records: PlayerRecords;
  readonly onStart: (stage: GameStageNumber) => void;
  readonly onHome: () => void;
}

export function GameListScreen({ records, onStart, onHome }: Props) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    buttons.current[0]?.focus();
  }, []);

  return (
    <section class="screen stages">
      <h2>{TEXT.game.title}</h2>
      <ol class="lesson-list" style={{ '--rows': String(Math.ceil(GAME_STAGES.length / 2)) }}>
        {GAME_STAGES.map((stage, index) => {
          const record = records[stage.stageId];
          return (
            <li key={stage.number} class="lesson-row" data-stage={stage.number}>
              <button
                type="button"
                class="lesson-choice"
                ref={(el) => {
                  buttons.current[index] = el;
                }}
                onClick={() => {
                  onStart(stage.number);
                }}
                onKeyDown={(event) => {
                  const next = moveIndex(event.key, index, GAME_STAGES.length);
                  if (next === null) return;
                  event.preventDefault();
                  buttons.current[next]?.focus();
                }}
              >
                <span class="lesson-number">{stage.number}</span>
                <span class="lesson-name">{stage.name}</span>
              </button>
              {record && (
                <>
                  <span class="stage-best" data-testid="stage-best">
                    {TEXT.records.best} {compareText(record.best)}
                  </span>
                  <MedalBadge medal={record.medal} />
                </>
              )}
            </li>
          );
        })}
      </ol>
      <button type="button" onClick={onHome}>
        {TEXT.backHome}
      </button>
    </section>
  );
}
