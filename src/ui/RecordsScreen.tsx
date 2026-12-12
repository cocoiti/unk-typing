// 「きろく」の画面（docs/spec/records.md「伸びの表示」「メダル」「記録を消す」）。今の遊ぶ人の記録だけを出す。
// 「ホームへ」「きろくを けす」は行のならびの外に置き、行のならびだけがその中で縦にスクロールする（PLAT-14）。
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { LESSONS } from '../data/lessons';
import { GAME_STAGES } from '../data/stages';
import type { Player } from '../domain/players';
import { MEDALS, medalCounts, type StageId, type StageRecord } from '../domain/records';
import type { PlayerRecords } from '../storage/records';
import { Mark } from './Mark';
import { MedalBadge } from './MedalBadge';
import { compareText, formatMonthDay, metricsOf } from './record-format';
import { TEXT } from './text';

type Tab = 'games' | 'lessons';

interface Row {
  readonly stageId: StageId;
  readonly name: string;
}

const ROWS: Readonly<Record<Tab, readonly Row[]>> = {
  games: GAME_STAGES.map(({ number, stageId, name }) => ({ stageId, name: `${String(number)}. ${name}` })),
  lessons: LESSONS.map(({ number, stageId }) => ({ stageId, name: `${String(number)}. ${TEXT.lessons.names[number]}` })),
};

interface Props {
  readonly player: Player;
  readonly records: PlayerRecords;
  readonly onHome: () => void;
  /** 今の遊ぶ人の記録をぜんぶ消す。「ほんとうに けす？」で「けす」を選んだときだけ呼ぶ。 */
  readonly onClear: () => void;
}

export function RecordsScreen({ player, records, onHome, onClear }: Props) {
  const [tab, setTab] = useState<Tab>('games');
  const [confirming, setConfirming] = useState(false);
  const byStage: Readonly<Partial<Record<StageId, StageRecord>>> = records;

  if (confirming) {
    return (
      <ClearConfirm
        onConfirm={() => {
          onClear();
          setConfirming(false);
        }}
        onCancel={() => {
          setConfirming(false);
        }}
      />
    );
  }

  const counts = medalCounts(Object.values(byStage));
  return (
    <section class="screen records">
      <div class="records-header">
        <h2>{TEXT.records.title}</h2>
        <div class="current-player">
          <Mark mark={player.mark} />
          <span class="nickname">{player.nickname}</span>
        </div>
        <ul class="medal-counts">
          {MEDALS.map((medal) => (
            <li key={medal} data-medal-count={medal}>
              <MedalBadge medal={medal} />
              <span class="medal-count">{counts[medal]}</span>
            </li>
          ))}
        </ul>
      </div>
      <div class="records-tabs">
        {(['games', 'lessons'] as const).map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={tab === t}
            onClick={() => {
              setTab(t);
            }}
          >
            {TEXT.records[t]}
          </button>
        ))}
      </div>
      <ol class="record-rows">
        {ROWS[tab].map(({ stageId, name }) => (
          <RecordRow key={stageId} stageId={stageId} name={name} record={byStage[stageId]} />
        ))}
      </ol>
      <div class="actions">
        <button type="button" onClick={onHome}>
          {TEXT.backHome}
        </button>
        <button
          type="button"
          class="danger"
          onClick={() => {
            setConfirming(true);
          }}
        >
          {TEXT.records.clear}
        </button>
      </div>
    </section>
  );
}

interface RowProps {
  readonly stageId: StageId;
  readonly name: string;
  readonly record: StageRecord | undefined;
}

function RecordRow({ stageId, name, record }: RowProps) {
  return (
    <li class="record-row">
      <span class="record-name">{name}</span>
      {record ? (
        <>
          <div class="record-best">
            <span class="record-best-label">{TEXT.records.best}</span>
            <dl class="record-numbers">
              {metricsOf(record.best).map(({ key, label, text }) => (
                <div key={key} class="record-number">
                  <dt>{label}</dt>
                  <dd>{text}</dd>
                </div>
              ))}
              <div class="record-number">
                <dt>{TEXT.records.day}</dt>
                <dd>{formatMonthDay(record.best.playedAt)}</dd>
              </div>
            </dl>
          </div>
          <MedalBadge medal={record.medal} />
          <div class="record-recent">
            <span id={`recent-${stageId}`}>{TEXT.records.recent}</span>
            <ol aria-labelledby={`recent-${stageId}`}>
              {record.recent.map((result, index) => (
                <li key={index}>{compareText(result)}</li>
              ))}
            </ol>
          </div>
        </>
      ) : (
        <span class="not-played">{TEXT.records.notPlayed}</span>
      )}
    </li>
  );
}

/** 「ほんとうに けす？」。「けす」を選んだときだけ消す。「やめる」と Esc では何も変えない。 */
function ClearConfirm({ onConfirm, onCancel }: { readonly onConfirm: () => void; readonly onCancel: () => void }) {
  const cancel = useRef<HTMLButtonElement>(null);
  // 確認が画面に出た時点で Esc を受けられるよう、描画の直後（paint の前）に登録する。
  // useEffect だと paint のあとに遅れて走り、その間の Esc を取りこぼす。
  useLayoutEffect(() => {
    // まちがえて Enter を押しても消えないよう、「やめる」を選択の位置にする。
    cancel.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [onCancel]);

  return (
    <section class="screen records-clear" role="alertdialog" aria-labelledby="records-clear-question" aria-describedby="records-clear-warning">
      <h2 id="records-clear-question">{TEXT.records.clearQuestion}</h2>
      <p id="records-clear-warning" class="warning">
        {TEXT.records.clearWarning}
      </p>
      <div class="actions">
        <button type="button" class="danger" onClick={onConfirm}>
          {TEXT.records.clearConfirm}
        </button>
        <button type="button" ref={cancel} onClick={onCancel}>
          {TEXT.cancel}
        </button>
      </div>
    </section>
  );
}
