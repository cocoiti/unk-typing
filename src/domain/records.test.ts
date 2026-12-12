import { describe, expect, it } from 'vitest';
import { addResult, type GameResult, type LessonResult, medalCounts, medalFor, type StageRecord } from './records';

const BASE_TIME = Date.now();

function game(score: number, accuracy = 95, n = 0): GameResult {
  return { score, accuracy, speed: score, playedAt: new Date(BASE_TIME + n * 60_000).toISOString() };
}

function lesson(accuracy: number, n = 0): LessonResult {
  return { accuracy, playedAt: new Date(BASE_TIME + n * 60_000).toISOString() };
}

function play<R extends GameResult | LessonResult>(results: readonly R[]): StageRecord<R> | undefined {
  return results.reduce<StageRecord<R> | undefined>((record, result) => addResult(record, result).record, undefined);
}

describe('RECORD-4: 同じステージを 11 回最後まで終えたとき、ならびは新しいほうから 10 回分で古い順', () => {
  it('RECORD-4: 11 回目を足すといちばん古い記録が消え、古い順に 10 回分が残る', () => {
    const results = Array.from({ length: 11 }, (_, i) => game(i + 1, 95, i));
    expect(play(results)?.recent.map((r) => r.score)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it('RECORD-4: 10 回目までは消えない', () => {
    const results = Array.from({ length: 10 }, (_, i) => game(i + 1, 95, i));
    expect(play(results)?.recent).toHaveLength(10);
  });
});

describe('RECORD-5: じこベストの記録が新しいほうから 10 回より前になったとき', () => {
  it('RECORD-5: じこベストはそのまま残る', () => {
    const first = game(500, 95, 0);
    const rest = Array.from({ length: 10 }, (_, i) => game(100, 95, i + 1));
    const record = play([first, ...rest]);
    expect(record?.recent).not.toContainEqual(first);
    expect(record?.best).toEqual(first);
  });
});

describe('RECORD-7: じこベストより高い得点で終えたとき', () => {
  it('RECORD-7: こうしんになり、じこベストが今回の結果に変わる', () => {
    const now = game(121, 90, 1);
    const outcome = addResult(play([game(120, 100, 0)]), now);
    expect(outcome.bestUpdated).toBe(true);
    expect(outcome.record.best).toEqual(now);
  });

  it('RECORD-7: きほんの練習のレッスンは正確さでくらべる', () => {
    const now = lesson(96, 1);
    const outcome = addResult(play([lesson(95, 0)]), now);
    expect(outcome.bestUpdated).toBe(true);
    expect(outcome.record.best).toEqual(now);
  });
});

describe('RECORD-8: じこベストと同じか低い得点で終えたとき', () => {
  it.each([120, 119, 0])('RECORD-8: 得点 %i ではこうしんにならず、じこベストは変わらない', (score) => {
    const best = game(120, 80, 0);
    const outcome = addResult(play([best]), game(score, 100, 1));
    expect(outcome.bestUpdated).toBe(false);
    expect(outcome.record.best).toEqual(best);
  });
});

describe('はじめての記録（records.md「じこベスト」）', () => {
  it('初めての記録はじこベストになり、こうしんではなく初めての記録として返る', () => {
    const result = game(50, 80, 0);
    const outcome = addResult(undefined, result);
    expect(outcome).toEqual({
      record: { recent: [result], best: result, medal: 'bronze' },
      previous: null,
      firstRecord: true,
      bestUpdated: false,
      medalUp: true,
    });
  });

  it('2 回目からは前回の記録を返す', () => {
    const previous = game(50, 80, 0);
    const outcome = addResult(play([game(40, 80, -1), previous]), game(60, 80, 1));
    expect(outcome.firstRecord).toBe(false);
    expect(outcome.previous).toEqual(previous);
  });
});

describe('RECORD-11〜13: 1 回のプレイの正確さでメダルが決まる', () => {
  it.each([0, 50, 89])('RECORD-11: 正確さ %i% はどう', (accuracy) => {
    expect(medalFor(accuracy)).toBe('bronze');
    expect(play([lesson(accuracy)])?.medal).toBe('bronze');
  });

  it.each([90, 95, 99])('RECORD-12: 正確さ %i% はぎん', (accuracy) => {
    expect(medalFor(accuracy)).toBe('silver');
    expect(play([lesson(accuracy)])?.medal).toBe('silver');
  });

  it('RECORD-13: 正確さ 100% はきん', () => {
    expect(medalFor(100)).toBe('gold');
    expect(play([game(10, 100)])?.medal).toBe('gold');
  });
});

describe('RECORD-14: メダルは下がらない', () => {
  it('RECORD-14: きんを持っているステージを正確さ 90% 未満で終えても、きんのまま', () => {
    const outcome = addResult(play([game(10, 100, 0)]), game(20, 50, 1));
    expect(outcome.record.medal).toBe('gold');
    expect(outcome.medalUp).toBe(false);
  });

  it('どうからぎんに上がったときは、上がったとして返る', () => {
    const outcome = addResult(play([game(10, 80, 0)]), game(20, 90, 1));
    expect(outcome.record.medal).toBe('silver');
    expect(outcome.medalUp).toBe(true);
  });

  it('同じメダルのときは、上がったとしない', () => {
    expect(addResult(play([game(10, 95, 0)]), game(20, 92, 1)).medalUp).toBe(false);
  });
});

describe('medalCounts', () => {
  it('ステージごとのいちばん上のメダルで、どう・ぎん・きんを数える', () => {
    const goldThenBronze = play([game(10, 100, 0), game(10, 50, 1)]);
    const silver = play([lesson(95)]);
    const bronze = play([lesson(50)]);
    expect(medalCounts([goldThenBronze, silver, bronze, undefined, play([lesson(100)])])).toEqual({ bronze: 1, silver: 1, gold: 2 });
  });

  it('記録がなければどれも 0', () => {
    expect(medalCounts([])).toEqual({ bronze: 0, silver: 0, gold: 0 });
    expect(medalCounts([undefined, undefined])).toEqual({ bronze: 0, silver: 0, gold: 0 });
  });
});
