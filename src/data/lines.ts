// 案内役のせりふ（docs/spec/presentation.md「案内役のキャラクター」）。
// 友だちの言い方で短く、ひらがな・カタカナ・数字だけで書く。場面ごとに 4 つ以上の候補を置く。
import { GUIDE_NAME, type GuideFace } from './guide';
import { pick, type Random } from '../domain/random';

/** せりふを出す場面。first は最初の画面、start は練習・ゲームの始まり、good・bad は結果の画面。 */
export type LineScene = 'first' | 'start' | 'good' | 'bad';

export const LINE_SCENES: readonly LineScene[] = ['first', 'start', 'good', 'bad'];

export const LINES: Readonly<Record<LineScene, readonly string[]>> = {
  first: [
    `やあ！ ぼく ${GUIDE_NAME}。いっしょに あそぼう！`,
    'まってたよ！ きょうは だれが あそぶ？',
    'ゆびの たいそう、はじめちゃおう！',
    'キーボードで あそぼうよ！ ぼく わくわく！',
    'ぷぷっ！ いまの おならじゃないよ。さあ あそぼう！',
  ],
  start: [
    'じゅんび できたら スペースキーだよ！',
    'あわてなくて いいよ。ゆっくり いこう！',
    'てを みないで うてるかな？ いっしょに やろう！',
    'すっきり さいごまで うちきろう！',
    'ゆびは ホームポジションから スタートだよ！',
  ],
  good: [
    'すごい！ ゆびが ノリノリだね！',
    'やったね！ うれしくて おなら でちゃいそう！',
    'かっこいい！ その ちょうしだよ！',
    'ばっちり！ ハイタッチしよう！',
  ],
  bad: [
    'おしい！ もういちど やってみよう！',
    'だいじょうぶ！ もういっかい いっしょに やろう！',
    'ゆっくりで いいよ。もういちど チャレンジしよう！',
    'れんしゅうすると ゆびが おぼえるよ。もういっかい やろう！',
  ],
};

/** 場面ごとの案内役の表情。 */
export const FACE_OF_SCENE: Readonly<Record<LineScene, GuideFace>> = {
  first: 'normal',
  start: 'normal',
  good: 'happy',
  bad: 'cheer',
};

/**
 * 結果の画面の場面。新しいメダルがついた・上がった、じこベストをこうしんした、正確さ（%）が 90 以上の
 * どれかなら good、それ以外は bad。
 */
export function resultScene(outcome: { readonly medalUp: boolean; readonly bestUpdated: boolean }, accuracy: number): Extract<LineScene, 'good' | 'bad'> {
  return outcome.medalUp || outcome.bestUpdated || accuracy >= 90 ? 'good' : 'bad';
}

/** 場面を受け取り、せりふを 1 つ返す。 */
export type LinePicker = (scene: LineScene) => string;

/**
 * せりふの選び手。同じ場面で直前に出したせりふを、続けて出さない（選び手を持っているあいだ覚える）。
 * 場面に候補がないときはデータの誤りなので例外を投げる。
 */
export function createLinePicker(random: Random, lines: Readonly<Record<LineScene, readonly string[]>> = LINES): LinePicker {
  const last = new Map<LineScene, string>();
  return (scene) => {
    const candidates = lines[scene];
    if (candidates.length === 0) throw new Error(`せりふの候補がない: ${scene}`);
    const previous = last.get(scene);
    const others = candidates.filter((line) => line !== previous);
    // 候補が 1 つ（または同じせりふだけ）のときは、続けて同じものを出すしかない。
    const pool = others.length > 0 ? others : candidates;
    const line = pool[pick(random, pool.length)] as string;
    last.set(scene, line);
    return line;
  };
}
