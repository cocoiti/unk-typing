// 押したキーで鳴らす効果音の種類（docs/spec/presentation.md「音」）。受け入れ条件そのもの（LOOK-10・11）は E2E が確かめる。
import { describe, expect, it } from 'vitest';
import { pressGameKey, startGame } from './game';
import { type KeyAction } from './key';
import { pressLessonKey, startLesson } from './lesson';
import { pressResultOf } from './press';

const char = (ch: string): KeyAction => ({ kind: 'char', ch });

describe('pressResultOf（きほんの練習）', () => {
  const ready = startLesson(['f', 'j']);
  const typing = pressLessonKey(ready, char(' '));

  it('じゅんびの画面のスペースキーでは鳴らさない', () => {
    expect(pressResultOf(ready, typing)).toBeNull();
  });
  it('お題のキーなら correct、ちがうキーなら miss', () => {
    expect(pressResultOf(typing, pressLessonKey(typing, char('f')))).toBe('correct');
    expect(pressResultOf(typing, pressLessonKey(typing, char('k')))).toBe('miss');
  });
  it('最後のお題のキーで終わったときも correct', () => {
    const last = pressLessonKey(typing, char('f'));
    const done = pressLessonKey(last, char('j'));
    expect(done.phase).toBe('done');
    expect(pressResultOf(last, done)).toBe('correct');
  });
  it('何も変わらないキー（Enter など）・終わったあとでは鳴らさない', () => {
    expect(pressResultOf(typing, pressLessonKey(typing, { kind: 'enter' }))).toBeNull();
    const done = pressLessonKey(pressLessonKey(typing, char('f')), char('j'));
    expect(pressResultOf(done, pressLessonKey(done, char('f')))).toBeNull();
  });
});

describe('pressResultOf（ゲーム）', () => {
  const ready = startGame(['いぬ']);
  const typing = pressGameKey(ready, char(' '), 0);

  it('じゅんびの画面のスペースキーでは鳴らさない', () => {
    expect(pressResultOf(ready, typing)).toBeNull();
  });
  it('合っているローマ字なら correct、ちがえば miss', () => {
    expect(pressResultOf(typing, pressGameKey(typing, char('i'), 1))).toBe('correct');
    expect(pressResultOf(typing, pressGameKey(typing, char('x'), 1))).toBe('miss');
  });
  it('最後のことばを打ち終えたときも correct', () => {
    const before = pressGameKey(pressGameKey(typing, char('i'), 1), char('n'), 2);
    const done = pressGameKey(before, char('u'), 3);
    expect(done.phase).toBe('done');
    expect(pressResultOf(before, done)).toBe('correct');
  });
});
