// ことばの集まりの検査（docs/spec/game.md「ステージの一覧」「ことばの集まり」）。
// 条件に合わないことばがあれば、どのことばかを出して落ちる。
// 出題（GAME-12）は src/domain/game.acceptance.test.ts が、この集まりで pickWords を呼んで確かめる。
import { describe, expect, it } from 'vitest';
import { GAME_STAGES, type GameStageNumber } from '../stages';
import { guide, isDone, isTypable, press, startJudge } from '../../domain/romaji';

const VOICED = new Set(Array.from('がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ'));
const SMALL = new Set(Array.from('ぁぃぅぇぉゃゅょっ'));
const YOON = new Set(Array.from('ゃゅょ'));

const has = (word: string, set: ReadonlySet<string>) => Array.from(word).some((ch) => set.has(ch));
const lengthIn = (word: string, min: number, max: number) => {
  const n = Array.from(word).length;
  return n >= min && n <= max;
};

/** ステージ 2〜7 の文字数と字の種類の決まり（「ステージの一覧」の表）。小さい字と「ー」も 1 文字に数える。 */
const RULES: Readonly<Record<Exclude<GameStageNumber, 1>, (word: string) => boolean>> = {
  2: (w) => lengthIn(w, 2, 3) && !has(w, VOICED) && !has(w, SMALL) && !w.includes('ー'),
  3: (w) => lengthIn(w, 4, 5) && !has(w, VOICED) && !has(w, SMALL) && !w.includes('ー'),
  4: (w) => lengthIn(w, 2, 5) && has(w, VOICED) && !has(w, SMALL) && !w.includes('ー'),
  5: (w) => lengthIn(w, 2, 6) && has(w, YOON) && !w.includes('っ') && !w.includes('ー'),
  6: (w) => lengthIn(w, 3, 6) && (w.includes('っ') || w.includes('ー')),
  7: (w) => lengthIn(w, 6, 12),
};

/** ガイドのとおりに打つと打ち終えられるか。 */
function typableByGuide(word: string): boolean {
  let state = startJudge(word);
  for (let i = 0; i < 100 && !isDone(state); i++) {
    const next = guide(state).find((part) => !part.done)?.text.charAt(0);
    if (next === undefined) return false;
    const pressed = press(state, next);
    if (pressed.result === 'miss') return false;
    state = pressed.state;
  }
  return isDone(state);
}

describe('ことばの集まり', () => {
  it('GAME-14: ステージ 2〜7 のどのことばも、そのステージの文字数と字の種類の決まりに合う', () => {
    for (const stage of GAME_STAGES) {
      if (stage.number === 1) continue;
      const rule = RULES[stage.number];
      expect({ stage: stage.number, bad: stage.words.filter((w) => !rule(w)) }).toEqual({ stage: stage.number, bad: [] });
    }
  });

  it('GAME-15: どのことばも、ひらがな（ステージ 6・7 は「ー」も）だけでできていて、ガイドのとおりに打つと最後まで打てる', () => {
    for (const stage of GAME_STAGES) {
      const allowed = stage.number === 6 || stage.number === 7 ? /^[ぁ-んー]+$/u : /^[ぁ-ん]+$/u;
      const bad = stage.words.filter((w) => !allowed.test(w) || !isTypable(w) || !typableByGuide(w));
      expect({ stage: stage.number, bad }).toEqual({ stage: stage.number, bad: [] });
    }
  });

  it('GAME-13: ステージ 2〜7 はどれも 30 以上のことばを持ち、同じステージの中に同じことばがない', () => {
    const few = GAME_STAGES.filter((s) => s.number !== 1 && s.words.length < 30).map((s) => [s.number, s.words.length]);
    expect(few).toEqual([]);
    for (const stage of GAME_STAGES) {
      const dup = stage.words.filter((w, i) => stage.words.indexOf(w) !== i);
      expect({ stage: stage.number, dup }).toEqual({ stage: stage.number, dup: [] });
    }
  });

  it('LOOK-23（お題）: どのステージのことばにも「うんこ」という書き方がない', () => {
    for (const stage of GAME_STAGES) {
      expect({ stage: stage.number, bad: stage.words.filter((w) => w.includes('うんこ')) }).toEqual({ stage: stage.number, bad: [] });
    }
  });

  it('検査の決まりは、決まりに合わないことばを見つける', () => {
    expect(RULES[2]('がっこう')).toBe(false);
    expect(RULES[3]('いぬ')).toBe(false);
    expect(RULES[4]('いぬ')).toBe(false);
    expect(RULES[5]('しゃっくり')).toBe(false);
    expect(RULES[6]('いぬ')).toBe(false);
    expect(RULES[7]('いぬ')).toBe(false);
    expect(typableByGuide('きって')).toBe(true);
  });
});
