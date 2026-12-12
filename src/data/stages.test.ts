import { describe, expect, it } from 'vitest';
import { GAME_STAGE_IDS } from '../domain/records';
import { GAME_STAGES, gameStageOf, nextGameStageNumber } from './stages';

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

describe('ステージの 1 回に出す数とことばの集まり（game.md「ステージの一覧」「出題」）', () => {
  it('1 回に出す数は、ステージ 1 が 20、ステージ 2〜7 が 10', () => {
    expect(GAME_STAGES.map((s) => s.count)).toEqual([20, 10, 10, 10, 10, 10, 10]);
  });

  it('ステージ 1 のことばの集まりは「あ」〜「ん」の 46 文字（「を」をふくみ、「ゐ」「ゑ」はふくまない）', () => {
    const words = gameStageOf(1).words;
    expect(words).toHaveLength(46);
    expect(new Set(words).size).toBe(46);
    expect(words).toContain('を');
    expect(words).toContain('ん');
    expect(words).not.toContain('ゐ');
    expect(words).not.toContain('ゑ');
  });

  it('どのステージも、ことばの集まりが 1 回に出す数以上ある', () => {
    for (const stage of GAME_STAGES) expect(stage.words.length).toBeGreaterThanOrEqual(stage.count);
  });

  it('gameStageOf は番号のステージを返す', () => {
    expect(gameStageOf(1).stageId).toBe('game-1');
    expect(gameStageOf(7).stageId).toBe('game-7');
  });

  it('nextGameStageNumber は次の番号、ステージ 7 では null', () => {
    expect(nextGameStageNumber(1)).toBe(2);
    expect(nextGameStageNumber(6)).toBe(7);
    expect(nextGameStageNumber(7)).toBeNull();
  });
});
