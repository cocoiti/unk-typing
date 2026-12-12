// じゅんびの画面と、お題のキーを打つ画面（docs/spec/lessons.md「レッスンの始まり」「お題のキーを打つ」「とちゅうでやめる」）。
// キーはページ全体で受け取る。入力欄を置かないので、日本語入力の変換の途中の文字は画面に出ない。
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { fingerFor, type Finger, HOME_KEYS, type Lesson } from '../data/lessons';
import { classifyKey } from '../domain/key';
import {
  lastPressOf,
  type LessonResultSummary,
  type LessonState,
  makeLessonKeys,
  pressLessonKey,
  startLesson,
  summarizeLesson,
} from '../domain/lesson';
import { pressResultOf } from '../domain/press';
import { Guide } from './Guide';
import { Hands } from './Hands';
import { keyLabel } from './key-label';
import { type KeyMark, Keyboard } from './Keyboard';
import { PressFeedback } from './PressFeedback';
import { playSound } from './sound';
import { TEXT } from './text';

interface Props {
  readonly lesson: Lesson;
  readonly onQuit: () => void;
  /** 最後のお題のキーまで打ったとき 1 回だけ呼ぶ。 */
  readonly onFinish: (summary: LessonResultSummary) => void;
}

const HOME_MARKS: ReadonlyMap<string, KeyMark> = new Map(HOME_KEYS.map((key) => [key, 'home']));
const HOME_FINGERS: Partial<Record<Finger, string>> = Object.fromEntries(
  HOME_KEYS.flatMap((key) => {
    const finger = fingerFor(key);
    return finger ? [[finger, key]] : [];
  }),
);
const HOME_LABEL = TEXT.lesson.homeKeys(HOME_KEYS.map(keyLabel).join(' '));

export function LessonScreen({ lesson, onQuit, onFinish }: Props) {
  const [state, setState] = useState<LessonState>(() => startLesson(makeLessonKeys(lesson, Math.random)));
  /** キーを続けて速く押しても 1 回ずつ判定と効果音を出せるよう、描画を待たずに今の状態を持つ。 */
  const latest = useRef(state);
  const root = useRef<HTMLElement>(null);
  const handlers = useRef({ onQuit, onFinish });
  handlers.current = { onQuit, onFinish };
  const finished = useRef(false);

  // 前の画面で選んでいたボタンに Enter・スペースが届かないよう、画面そのものを選択の位置にする。
  useEffect(() => {
    root.current?.focus();
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const action = classifyKey(event);
      if (action.kind === 'escape') {
        event.preventDefault();
        handlers.current.onQuit();
        return;
      }
      // 文字のキーは判定だけに使う（スペースでページが動いたり、ボタンが押されたりしないようにする）。
      if (action.kind === 'char') event.preventDefault();
      const current = latest.current;
      const next = pressLessonKey(current, action);
      if (next === current) return;
      latest.current = next;
      setState(next);
      const result = pressResultOf(current, next);
      if (result) playSound(result);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (state.phase !== 'done' || finished.current) return;
    finished.current = true;
    handlers.current.onFinish(summarizeLesson(state));
  }, [state]);

  const name = TEXT.lessons.names[lesson.number];

  /** 案内役の横に出すもの（top）と、その下のキーボードの絵と手の絵（pictures）。 */
  function body(): { top: ComponentChildren; pictures: ComponentChildren } {
    if (state.phase === 'ready') {
      return {
        top: (
          <>
            <p class="guide">{TEXT.lesson.homePosition}</p>
            <p class="press-space">{TEXT.lesson.pressSpace}</p>
          </>
        ),
        pictures: (
          <>
            <Keyboard marks={HOME_MARKS} label={HOME_LABEL} />
            <Hands active={new Set(Object.keys(HOME_FINGERS) as Finger[])} tips={HOME_FINGERS} label={HOME_LABEL} />
          </>
        ),
      };
    }
    if (state.phase === 'done') return { top: null, pictures: null };
    const target = state.keys[state.index] ?? '';
    const finger = fingerFor(target);
    const marks = new Map<string, KeyMark>([[target, 'target']]);
    if (state.wrongKey !== null) marks.set(state.wrongKey, 'wrong');
    const keyboardLabel = [TEXT.lesson.target(keyLabel(target)), state.wrongKey === null ? '' : TEXT.lesson.wrong(keyLabel(state.wrongKey))]
      .filter((text) => text !== '')
      .join('、');
    return {
      top: (
        <>
          <div class="lesson-status">
            <p>
              <span class="status-label">{TEXT.lesson.progress}</span>{' '}
              <span data-testid="progress">{`${String(state.index + 1)} / ${String(state.keys.length)}`}</span>
            </p>
            <p>
              <span class="status-label">{TEXT.lesson.misses}</span> <span data-testid="misses">{state.misses}</span>
            </p>
            <PressFeedback result={lastPressOf(state)} count={state.index + state.misses} />
          </div>
          <p class="prompt-key" data-testid="prompt-key" aria-label={TEXT.lesson.prompt} aria-live="polite">
            {keyLabel(target)}
          </p>
        </>
      ),
      pictures: (
        <>
          <Keyboard marks={marks} label={keyboardLabel} />
          <Hands active={new Set(finger ? [finger] : [])} label={finger ? TEXT.lesson.fingers[finger] : ''} />
        </>
      ),
    };
  }

  const { top, pictures } = body();

  return (
    <section class="screen lesson" ref={root} tabIndex={-1} data-phase={state.phase}>
      <div class="lesson-header">
        <h2>
          {lesson.number}. {name}
        </h2>
        <button type="button" class="small" onClick={onQuit}>
          {TEXT.cancel}
        </button>
      </div>
      <div class="play-top">
        <Guide scene="start" compact={state.phase === 'typing'} />
        <div class="play-main">{top}</div>
      </div>
      {pictures !== null && <div class="lesson-pictures">{pictures}</div>}
    </section>
  );
}
