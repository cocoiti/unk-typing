import { describe, expect, it } from 'vitest';
import { fingerFor, FINGER_KEYS, HOME_KEYS, LESSONS, lessonOf, nextLessonNumber } from './lessons';

describe('指の使い分け（lessons.md「指の使い分け」の表）', () => {
  // SPEC の表をそのまま写したもの。
  const TABLE: readonly [string, string][] = [
    ['leftPinky', 'Q A Z'],
    ['leftRing', 'W S X'],
    ['leftMiddle', 'E D C'],
    ['leftIndex', 'R T F G V B'],
    ['rightIndex', 'Y U H J N M'],
    ['rightMiddle', 'I K'],
    ['rightRing', 'O L'],
    ['rightPinky', 'P ;'],
  ];

  it.each(TABLE.flatMap(([finger, keys]) => keys.split(' ').map((key) => [key, finger])))('%s は %s で打つ', (key, finger) => {
    expect(fingerFor(key.toLowerCase())).toBe(finger);
  });

  it('A〜Z と ; の 27 キーがどれも表にあり、ほかのキーはない', () => {
    const all = Object.values(FINGER_KEYS).flat().sort();
    expect(all).toEqual([';', ...Array.from('abcdefghijklmnopqrstuvwxyz')].sort());
  });

  it.each([' ', '1', '-', 'A', ''])('表にないキー %j は null', (key) => {
    expect(fingerFor(key)).toBeNull();
  });

  it('ホームポジションは A S D F J K L ; の 8 つ', () => {
    expect(HOME_KEYS).toEqual(['a', 's', 'd', 'f', 'j', 'k', 'l', ';']);
  });
});

describe('レッスンの一覧（lessons.md「レッスンの一覧」の表）', () => {
  it('9 つのレッスンが番号の順に並び、対象キーと打つキーの数が表のとおり', () => {
    expect(LESSONS.map((l) => [l.number, l.stageId, l.keys.join(' ').toUpperCase(), l.length])).toEqual([
      [1, 'lesson-1', 'F J', 20],
      [2, 'lesson-2', 'A S D F', 20],
      [3, 'lesson-3', 'J K L ;', 20],
      [4, 'lesson-4', 'A S D F G H J K L ;', 20],
      [5, 'lesson-5', 'Q W E R T', 20],
      [6, 'lesson-6', 'Y U I O P', 20],
      [7, 'lesson-7', 'Z X C V B', 20],
      [8, 'lesson-8', 'N M', 20],
      [9, 'lesson-9', 'A B C D E F G H I J K L M N O P Q R S T U V W X Y Z', 52],
    ]);
  });

  it('lessonOf は番号のレッスンを返す', () => {
    expect(lessonOf(1).stageId).toBe('lesson-1');
    expect(lessonOf(9).stageId).toBe('lesson-9');
  });

  it('次の番号のレッスンは 1〜8 では番号 + 1、9 では null', () => {
    expect(nextLessonNumber(1)).toBe(2);
    expect(nextLessonNumber(8)).toBe(9);
    expect(nextLessonNumber(9)).toBeNull();
  });
});
