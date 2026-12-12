// 画面のことば・お題・案内役の名前の決まり（docs/spec/presentation.md「画面のことば」「案内役のキャラクター」）。
// 文言は text.ts・lines.ts・guide.ts・レッスンとステージの名前・ことばの集まりから集める。
import { describe, expect, it } from 'vitest';
import { GUIDE_NAME } from '../data/guide';
import { LINE_SCENES, LINES } from '../data/lines';
import { GAME_STAGES } from '../data/stages';
import { TEXT } from './text';

/** オブジェクトの中の文字列をすべて集める。関数は見本の引数で呼んだ結果を集める。 */
function stringsIn(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (typeof value === 'function') return stringsIn((value as (arg: string) => unknown)('X'));
  if (typeof value === 'object' && value !== null) return Object.values(value).flatMap(stringsIn);
  return [];
}

const SCREEN_TEXTS = [...stringsIn(TEXT), ...LINE_SCENES.flatMap((scene) => LINES[scene]), GUIDE_NAME, ...GAME_STAGES.map((s) => s.name)];
const WORDS = GAME_STAGES.flatMap((s) => s.words);

/** 漢字が入っているか（画面のことばは ruby を付けないかぎり漢字を使わない）。 */
const hasKanji = (text: string) => /\p{Script=Han}/u.test(text);

/** 「うんこ」の表記、案内役が教える人を名のること、「うんち」と学習の本を思わせることばの組み合わせ。 */
function brandProblems(text: string): string[] {
  const problems: string[] = [];
  if (text.includes('うんこ') || text.includes('ウンコ')) problems.push('うんこ');
  for (const teacher of ['先生', '博士', 'せんせい', 'はかせ']) if (text.includes(teacher)) problems.push(teacher);
  if (text.includes('うんち') || text.includes('ウンチ')) {
    for (const word of ['ドリル', '漢字', 'かんじ', '学園', 'がくえん']) if (text.includes(word)) problems.push(`うんち+${word}`);
  }
  return problems;
}

describe('画面のことば', () => {
  it('集める文言には、text.ts・せりふ・案内役の名前・レッスンとステージの名前が入っている', () => {
    expect(SCREEN_TEXTS).toContain(TEXT.lessons.names[1]);
    expect(SCREEN_TEXTS).toContain(GAME_STAGES[0]?.name);
    expect(SCREEN_TEXTS).toContain(LINES.bad[0]);
    expect(SCREEN_TEXTS).toContain('ぽてぴ');
    expect(SCREEN_TEXTS).toContain(TEXT.remove.question('X'));
  });

  it('LOOK-5: text.ts・せりふ・レッスンとステージの名前・案内役の名前に、漢字がない', () => {
    expect(SCREEN_TEXTS.filter(hasKanji)).toEqual([]);
    expect(['ひらがな', 'カタカナ 8', 'A S D'].filter(hasKanji)).toEqual([]);
    expect(['遊ぶ', 'ねこ と 犬'].filter(hasKanji)).toEqual(['遊ぶ', 'ねこ と 犬']);
  });

  it('LOOK-23: 画面のことば・お題・案内役の名前に「うんこ」がなく、「先生」「博士」と名のらず、「うんち」と学習の本を思わせることばの組み合わせがない', () => {
    expect([...SCREEN_TEXTS, ...WORDS].flatMap((text) => brandProblems(text).map((p) => `${text}: ${p}`))).toEqual([]);
    expect(GUIDE_NAME).not.toMatch(/うんち|うんこ/);
  });

  it('LOOK-23 の検査は、決まりに合わない書き方を見つける', () => {
    expect(brandProblems('うんこ')).toEqual(['うんこ']);
    expect(brandProblems('ぼくは はかせ')).toEqual(['はかせ']);
    expect(brandProblems('うんちドリル')).toEqual(['うんち+ドリル']);
    expect(brandProblems('うんち がくえん')).toEqual(['うんち+がくえん']);
    expect(brandProblems('うんちの ゲーム')).toEqual([]);
    expect(brandProblems('ドリルで あなを あける')).toEqual([]);
  });
});
