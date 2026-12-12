// 記録の数字・日付・前回との差の出し方（docs/spec/records.md「伸びの表示」）。結果の画面と「きろく」の画面が使う。
import type { StageResult } from '../domain/records';
import { TEXT } from './text';

export type MetricKey = 'score' | 'accuracy' | 'speed';

export interface Metric {
  readonly key: MetricKey;
  readonly label: string;
  readonly value: number;
  /** 画面に出す形（正確さは %）。 */
  readonly text: string;
}

const LABELS: Readonly<Record<MetricKey, string>> = {
  score: TEXT.records.score,
  accuracy: TEXT.records.accuracy,
  speed: TEXT.records.speed,
};

function metric(key: MetricKey, value: number): Metric {
  return { key, label: LABELS[key], value, text: key === 'accuracy' ? `${String(value)}%` : String(value) };
}

/** 結果の数字。ゲームのステージは得点・正確さ・速さ、きほんの練習のレッスンは正確さだけ。 */
export function metricsOf(result: StageResult): Metric[] {
  return 'score' in result
    ? [metric('score', result.score), metric('accuracy', result.accuracy), metric('speed', result.speed)]
    : [metric('accuracy', result.accuracy)];
}

/** くらべる数字（ゲームのステージは得点、きほんの練習のレッスンは正確さ）を画面に出す形にする。 */
export function compareText(result: StageResult): string {
  return 'score' in result ? metric('score', result.score).text : metric('accuracy', result.accuracy).text;
}

/** 前回との差。上がったら「+5 アップ」、同じなら「0」、下がったら「-3」。 */
export function formatDiff(current: number, previous: number): string {
  const delta = current - previous;
  if (delta > 0) return `+${String(delta)} ${TEXT.result.up}`;
  if (delta < 0) return `-${String(-delta)}`;
  return '0';
}

export interface MetricDiff {
  readonly key: MetricKey;
  readonly label: string;
  readonly text: string;
}

/** 今回と前回の、数字ごとの差（formatDiff の形）。前回がない（初めての記録）ときは空。 */
export function diffsOf(current: StageResult, previous: StageResult | null): MetricDiff[] {
  if (!previous) return [];
  const before = metricsOf(previous);
  return metricsOf(current).flatMap(({ key, label, value }) => {
    const old = before.find((m) => m.key === key);
    return old ? [{ key, label, text: formatDiff(value, old.value) }] : [];
  });
}

/** 遊んだ日時（ISO 8601）を、端末のローカル時刻の M/D（例 12/5）にする。年と「月」「日」は出さない。 */
export function formatMonthDay(playedAt: string): string {
  const date = new Date(playedAt);
  return `${String(date.getMonth() + 1)}/${String(date.getDate())}`;
}
