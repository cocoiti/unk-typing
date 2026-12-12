// きほんの練習のレッスンと指の使い分けの表（docs/spec/lessons.md「レッスンの一覧」「指の使い分け」）。
// キーは小文字の英字と ; で持つ（classifyKey が返す文字と同じ）。画面に出すときは大文字にする。
import type { LessonStageId } from '../domain/records';

export type Finger =
  | 'leftPinky'
  | 'leftRing'
  | 'leftMiddle'
  | 'leftIndex'
  | 'rightIndex'
  | 'rightMiddle'
  | 'rightRing'
  | 'rightPinky';

/** 指ごとに受け持つキー（lessons.md「指の使い分け」の表）。 */
export const FINGER_KEYS: Readonly<Record<Finger, readonly string[]>> = {
  leftPinky: ['q', 'a', 'z'],
  leftRing: ['w', 's', 'x'],
  leftMiddle: ['e', 'd', 'c'],
  leftIndex: ['r', 't', 'f', 'g', 'v', 'b'],
  rightIndex: ['y', 'u', 'h', 'j', 'n', 'm'],
  rightMiddle: ['i', 'k'],
  rightRing: ['o', 'l'],
  rightPinky: ['p', ';'],
};

const FINGER_OF_KEY: ReadonlyMap<string, Finger> = new Map(
  (Object.entries(FINGER_KEYS) as [Finger, readonly string[]][]).flatMap(([finger, keys]) => keys.map((key): [string, Finger] => [key, finger])),
);

/** そのキーを打つ指。表にないキー（数字・スペースなど）は null。 */
export function fingerFor(key: string): Finger | null {
  return FINGER_OF_KEY.get(key) ?? null;
}

/** ホームポジションのキー（左手の小指から右手の小指の順）。 */
export const HOME_KEYS: readonly string[] = ['a', 's', 'd', 'f', 'j', 'k', 'l', ';'];

export const LESSON_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
export type LessonNumber = (typeof LESSON_NUMBERS)[number];

export interface Lesson {
  readonly number: LessonNumber;
  readonly stageId: LessonStageId;
  /** 対象キー。 */
  readonly keys: readonly string[];
  /** 1 回のレッスンで打つキーの数。 */
  readonly length: number;
}

const ALPHABET = Array.from('abcdefghijklmnopqrstuvwxyz');

/** きほんの練習の 9 つのレッスン（番号の順）。 */
export const LESSONS: readonly Lesson[] = [
  { number: 1, stageId: 'lesson-1', keys: ['f', 'j'], length: 20 },
  { number: 2, stageId: 'lesson-2', keys: ['a', 's', 'd', 'f'], length: 20 },
  { number: 3, stageId: 'lesson-3', keys: ['j', 'k', 'l', ';'], length: 20 },
  { number: 4, stageId: 'lesson-4', keys: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';'], length: 20 },
  { number: 5, stageId: 'lesson-5', keys: ['q', 'w', 'e', 'r', 't'], length: 20 },
  { number: 6, stageId: 'lesson-6', keys: ['y', 'u', 'i', 'o', 'p'], length: 20 },
  { number: 7, stageId: 'lesson-7', keys: ['z', 'x', 'c', 'v', 'b'], length: 20 },
  { number: 8, stageId: 'lesson-8', keys: ['n', 'm'], length: 20 },
  { number: 9, stageId: 'lesson-9', keys: ALPHABET, length: 52 },
];

export function lessonOf(number: LessonNumber): Lesson {
  const lesson = LESSONS[number - 1];
  if (!lesson) throw new Error(`レッスン ${String(number)} がない`);
  return lesson;
}

/** 次の番号のレッスン。最後のレッスンなら null。 */
export function nextLessonNumber(number: LessonNumber): LessonNumber | null {
  return LESSON_NUMBERS.find((n) => n === number + 1) ?? null;
}
