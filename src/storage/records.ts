// 記録の保存（docs/spec/records.md「記録の保存」「保存できないとき」）。形式は docs/adr/2026-12-12-local-storage-format.md。
// 読めない値（こわれた記録）は「記録なし」として扱う。ステージ 1 つの形がちがうときは、そのステージだけ記録なしにする。
import {
  addResult,
  isGameStageId,
  isLessonStageId,
  type AddOutcome,
  type GameResult,
  type GameStageId,
  type LessonResult,
  type LessonStageId,
  type Medal,
  RECENT_LIMIT,
  type StageRecord,
  type StageResult,
} from '../domain/records';
import type { KeyValueStore } from './kv';
import { isPlainObject, parseJson } from './parse';

export const RECORDS_KEY = 'unk-typing:v1:records';

/** 1 人の遊ぶ人の、ステージごとの記録。まだ遊んでいないステージはない。 */
export type PlayerRecords = { readonly [K in LessonStageId]?: StageRecord<LessonResult> } & {
  readonly [K in GameStageId]?: StageRecord<GameResult>;
};

/** 遊ぶ人の id（10 進の文字列）ごとの記録。 */
type AllRecords = Readonly<Record<string, PlayerRecords>>;

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isAccuracy(value: unknown): value is number {
  return isCount(value) && value <= 100;
}

function isDateTime(value: unknown): value is string {
  return typeof value === 'string' && value !== '' && !Number.isNaN(Date.parse(value));
}

function isMedal(value: unknown): value is Medal {
  return value === 'bronze' || value === 'silver' || value === 'gold';
}

function parseGameResult(value: unknown): GameResult | null {
  if (!isPlainObject(value)) return null;
  const { score, accuracy, speed, playedAt } = value;
  if (!isCount(score) || !isAccuracy(accuracy) || !isCount(speed) || !isDateTime(playedAt)) return null;
  return { score, accuracy, speed, playedAt };
}

function parseLessonResult(value: unknown): LessonResult | null {
  if (!isPlainObject(value)) return null;
  const { accuracy, playedAt } = value;
  if (!isAccuracy(accuracy) || !isDateTime(playedAt)) return null;
  return { accuracy, playedAt };
}

function parseStageRecord<R extends StageResult>(value: unknown, parseResult: (v: unknown) => R | null): StageRecord<R> | null {
  if (!isPlainObject(value)) return null;
  const { recent, best, medal } = value;
  if (!Array.isArray(recent) || recent.length === 0 || recent.length > RECENT_LIMIT || !isMedal(medal)) return null;
  const parsedRecent: R[] = [];
  for (const item of recent) {
    const parsed = parseResult(item);
    if (!parsed) return null;
    parsedRecent.push(parsed);
  }
  const parsedBest = parseResult(best);
  if (!parsedBest) return null;
  return { recent: parsedRecent, best: parsedBest, medal };
}

function parsePlayerRecords(value: unknown): PlayerRecords {
  if (!isPlainObject(value)) return {};
  const records: Record<string, StageRecord> = {};
  for (const [stageId, stageValue] of Object.entries(value)) {
    const parsed = isLessonStageId(stageId)
      ? parseStageRecord(stageValue, parseLessonResult)
      : isGameStageId(stageId)
        ? parseStageRecord(stageValue, parseGameResult)
        : null;
    if (parsed) records[stageId] = parsed;
  }
  return records;
}

function isPlayerIdKey(key: string): boolean {
  return /^[1-9][0-9]*$/.test(key) && Number.isSafeInteger(Number(key));
}

function readAll(store: KeyValueStore): AllRecords {
  const raw = store.get(RECORDS_KEY);
  if (raw === null) return {};
  const value = parseJson(raw);
  if (!isPlainObject(value)) return {};
  const all: Record<string, PlayerRecords> = {};
  for (const [playerId, playerValue] of Object.entries(value)) {
    if (!isPlayerIdKey(playerId)) continue;
    const records = parsePlayerRecords(playerValue);
    if (Object.keys(records).length > 0) all[playerId] = records;
  }
  return all;
}

function writeAll(store: KeyValueStore, all: AllRecords): void {
  if (Object.keys(all).length === 0) store.remove(RECORDS_KEY);
  else store.set(RECORDS_KEY, JSON.stringify(all));
}

/** その遊ぶ人の記録。まだない・読めないときは空。 */
export function loadPlayerRecords(store: KeyValueStore, playerId: number): PlayerRecords {
  return readAll(store)[String(playerId)] ?? {};
}

/** 最後まで終えたプレイの結果を、その遊ぶ人のそのステージの記録として保存する。 */
export function saveStageResult(store: KeyValueStore, playerId: number, stageId: LessonStageId, result: LessonResult): AddOutcome<LessonResult>;
export function saveStageResult(store: KeyValueStore, playerId: number, stageId: GameStageId, result: GameResult): AddOutcome<GameResult>;
export function saveStageResult(
  store: KeyValueStore,
  playerId: number,
  stageId: LessonStageId | GameStageId,
  result: StageResult,
): AddOutcome {
  const all = readAll(store);
  const key = String(playerId);
  const records: Readonly<Record<string, StageRecord>> = all[key] ?? {};
  const outcome = addResult(records[stageId], result);
  writeAll(store, { ...all, [key]: { ...records, [stageId]: outcome.record } });
  return outcome;
}

/** その遊ぶ人の記録をぜんぶ消す。ほかの遊ぶ人の記録は変えない。 */
export function deletePlayerRecords(store: KeyValueStore, playerId: number): void {
  const all = readAll(store);
  const key = String(playerId);
  if (!(key in all)) return;
  writeAll(store, Object.fromEntries(Object.entries(all).filter(([id]) => id !== key)));
}

/**
 * 持ち主（playerIds）のいない記録を消す。読めない部分も、記録なしとしてこのときに取りのぞく。
 * 保存されている中身が変わらないときは書かない。
 */
export function keepRecordsOf(store: KeyValueStore, playerIds: readonly number[]): void {
  const raw = store.get(RECORDS_KEY);
  if (raw === null) return;
  const owners = new Set(playerIds.map(String));
  const kept = Object.fromEntries(Object.entries(readAll(store)).filter(([id]) => owners.has(id)));
  if (Object.keys(kept).length > 0 && JSON.stringify(kept) === raw) return;
  writeAll(store, kept);
}
