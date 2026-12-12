import { describe, expect, it } from 'vitest';
import { compareText, diffsOf, formatDiff, formatMonthDay, metricsOf } from './record-format';

describe('formatDiff', () => {
  it.each([
    [100, 95, '+5 アップ'],
    [1, 0, '+1 アップ'],
    [80, 80, '0'],
    [0, 0, '0'],
    [92, 95, '-3'],
    [0, 100, '-100'],
  ])('今回 %i・前回 %i は %j', (current, previous, text) => {
    expect(formatDiff(current, previous)).toBe(text);
  });
});

describe('formatMonthDay', () => {
  it('端末のローカル時刻の月と日を M/D で出し、年と「月」「日」を出さない', () => {
    expect(formatMonthDay(new Date(2026, 11, 5, 9, 0).toISOString())).toBe('12/5');
  });

  it('ローカル時刻の日のかわり目（0:00 と 23:59）で、その日の日付になる', () => {
    expect(formatMonthDay(new Date(2026, 0, 1, 0, 0).toISOString())).toBe('1/1');
    expect(formatMonthDay(new Date(2026, 0, 31, 23, 59).toISOString())).toBe('1/31');
  });

  it('UTC ではなくローカル時刻（Asia/Tokyo）で日付を決める', () => {
    expect(formatMonthDay('2026-12-04T15:30:00.000Z')).toBe('12/5');
  });
});

describe('metricsOf', () => {
  it('ゲームのステージの結果は得点・正確さ・速さの順', () => {
    expect(metricsOf({ score: 120, accuracy: 95, speed: 126, playedAt: '2026-12-05T00:00:00.000Z' })).toEqual([
      { key: 'score', label: 'とくてん', value: 120, text: '120' },
      { key: 'accuracy', label: 'せいかくさ', value: 95, text: '95%' },
      { key: 'speed', label: 'はやさ', value: 126, text: '126' },
    ]);
  });

  it('きほんの練習のレッスンの結果は正確さだけ', () => {
    expect(metricsOf({ accuracy: 80, playedAt: '2026-12-05T00:00:00.000Z' })).toEqual([
      { key: 'accuracy', label: 'せいかくさ', value: 80, text: '80%' },
    ]);
  });
});

describe('compareText', () => {
  it('ゲームのステージは得点、きほんの練習のレッスンは正確さを出す', () => {
    expect(compareText({ score: 120, accuracy: 95, speed: 126, playedAt: '2026-12-05T00:00:00.000Z' })).toBe('120');
    expect(compareText({ accuracy: 80, playedAt: '2026-12-05T00:00:00.000Z' })).toBe('80%');
  });
});

describe('diffsOf', () => {
  const at = '2026-12-05T00:00:00.000Z';

  it('前回がない（初めての記録）ときは差を出さない', () => {
    expect(diffsOf({ accuracy: 80, playedAt: at }, null)).toEqual([]);
  });

  it('きほんの練習のレッスンは正確さの差だけ', () => {
    expect(diffsOf({ accuracy: 100, playedAt: at }, { accuracy: 95, playedAt: at })).toEqual([
      { key: 'accuracy', label: 'せいかくさ', text: '+5 アップ' },
    ]);
  });

  it('ゲームのステージは得点・正確さ・速さそれぞれの差で、上がったものにだけ「アップ」がつく', () => {
    expect(
      diffsOf({ score: 120, accuracy: 92, speed: 130, playedAt: at }, { score: 100, accuracy: 95, speed: 130, playedAt: at }).map((d) => [
        d.key,
        d.text,
      ]),
    ).toEqual([
      ['score', '+20 アップ'],
      ['accuracy', '-3'],
      ['speed', '0'],
    ]);
  });
});
