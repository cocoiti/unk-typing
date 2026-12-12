import { describe, expect, it } from 'vitest';
import { GAME_STAGE_IDS } from '../domain/records';
import { GAME_STAGES } from './stages';

describe('ゲームのステージ（game.md「ステージの一覧」の表）', () => {
  it('7 つのステージが番号の順に、表の名前で並ぶ', () => {
    expect(GAME_STAGES.map((s) => [s.number, s.name])).toEqual([
      [1, 'ひらがな 1 もじ'],
      [2, 'みじかい ことば'],
      [3, 'ことば'],
      [4, 'にごる おと'],
      [5, 'ちいさい ゃ・ゅ・ょ'],
      [6, 'っ と ー'],
      [7, 'ぜんぶ まぜ'],
    ]);
  });

  it('記録のステージの id と同じ順に 1 つずつ対応する', () => {
    expect(GAME_STAGES.map((s) => s.stageId)).toEqual(GAME_STAGE_IDS);
  });
});
