// 結果の画面に足す記録の表示（docs/spec/records.md「じこベスト」「伸びの表示」「メダル」）。
// ResultScreen の children に入れる。きほんの練習もゲームも、保存した記録の入れかえの結果（AddOutcome）をそのまま渡す。
import type { AddOutcome } from '../domain/records';
import { MedalBadge } from './MedalBadge';
import { diffsOf } from './record-format';
import { TEXT } from './text';

export function ResultRecord({ outcome }: { readonly outcome: AddOutcome }) {
  const { record, previous, firstRecord, bestUpdated, medalUp } = outcome;
  // 今回の結果は、記録のならびのいちばん新しいもの。
  const current = record.recent[record.recent.length - 1];
  const diffs = current ? diffsOf(current, previous) : [];

  return (
    <div class="result-record">
      {firstRecord && <p class="record-news">{TEXT.result.firstRecord}</p>}
      {bestUpdated && <p class="record-news">{TEXT.result.bestUpdated}</p>}
      {diffs.length > 0 && (
        <div class="result-diffs">
          <p>{TEXT.result.previous}</p>
          <dl>
            {diffs.map(({ key, label, text }) => (
              <div key={key} class="result-diff" data-diff={key}>
                <dt>{label}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      <div class="result-medal">
        <span>{medalUp ? TEXT.result.newMedal : TEXT.result.medal}</span>
        <MedalBadge medal={record.medal} size={40} />
      </div>
    </div>
  );
}
