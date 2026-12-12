// ゲームのじゅんびの画面と、ことばを打つ画面（docs/spec/game.md「ゲームの始まり」「ことばを打つ」「とちゅうでやめる」）。
// キーはページ全体で受け取る。入力欄を置かないので、日本語入力の変換の途中の文字は画面に出ない。
// キーボードの絵と手の絵は出さない。タイマーで画面を変えない（待っても、ことば・何問めか・ミスの数は変わらない）。
import { useEffect, useRef, useState } from 'preact/hooks';
import type { GameStage } from '../data/stages';
import { type GameResultSummary, type GameState, pickWords, pressGameKey, startGame, summarizeGame } from '../domain/game';
import { classifyKey } from '../domain/key';
import { pressResultOf } from '../domain/press';
import { guide } from '../domain/romaji';
import { Guide } from './Guide';
import { PressFeedback } from './PressFeedback';
import { playSound } from './sound';
import { TEXT } from './text';

interface Props {
  readonly stage: GameStage;
  readonly onQuit: () => void;
  /** 最後のことばを打ち終えたとき 1 回だけ呼ぶ。 */
  readonly onFinish: (summary: GameResultSummary) => void;
  /** 今の時刻（ミリ秒）。テストで差しかえる。 */
  readonly now?: () => number;
}

export function GameScreen({ stage, onQuit, onFinish, now = () => performance.now() }: Props) {
  const [state, setState] = useState<GameState>(() => startGame(pickWords(stage.words, stage.count, Math.random)));
  /** キーを続けて速く押しても 1 回ずつ判定と効果音を出せるよう、描画を待たずに今の状態を持つ。 */
  const latest = useRef(state);
  const root = useRef<HTMLElement>(null);
  const handlers = useRef({ onQuit, onFinish, now });
  handlers.current = { onQuit, onFinish, now };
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
      const next = pressGameKey(current, action, handlers.current.now());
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
    handlers.current.onFinish(summarizeGame(state));
  }, [state]);

  function body() {
    if (state.phase === 'ready') return <p class="press-space">{TEXT.lesson.pressSpace}</p>;
    if (state.phase === 'done') return null;
    const word = state.words[state.index] ?? '';
    return (
      <>
        <div class="lesson-status">
          <p>
            <span class="status-label">{TEXT.lesson.progress}</span>{' '}
            <span data-testid="progress">{`${String(state.index + 1)} / ${String(state.words.length)}`}</span>
          </p>
          <p>
            <span class="status-label">{TEXT.lesson.misses}</span> <span data-testid="misses">{state.misses}</span>
          </p>
          <PressFeedback result={state.lastPress} count={state.correct + state.misses} />
        </div>
        <p class="prompt-word" data-testid="prompt-word" aria-label={TEXT.game.prompt} aria-live="polite">
          {word}
        </p>
        <p class="romaji-guide" data-testid="guide" aria-label={TEXT.game.guide}>
          {guide(state.judge).map((part, i) => (
            <span key={i} class={part.done ? 'done' : 'todo'} data-done={part.done ? 'true' : 'false'}>
              {part.text}
            </span>
          ))}
        </p>
      </>
    );
  }

  return (
    <section class="screen game" ref={root} tabIndex={-1} data-phase={state.phase}>
      <div class="lesson-header">
        <h2>
          {stage.number}. {stage.name}
        </h2>
        <button type="button" class="small" onClick={onQuit}>
          {TEXT.cancel}
        </button>
      </div>
      <div class="play-top">
        <Guide scene="start" compact={state.phase === 'typing'} />
        <div class="play-main">{body()}</div>
      </div>
    </section>
  );
}
