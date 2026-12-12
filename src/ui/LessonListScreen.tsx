// レッスンの一覧（docs/spec/lessons.md「レッスンの一覧」）。どのレッスンも最初から選べる。マウス・タッチでも、矢印キーと Enter でも選べる。
import { useEffect, useRef } from 'preact/hooks';
import { LESSONS, type LessonNumber } from '../data/lessons';
import type { LessonStageId } from '../domain/records';
import { moveIndex } from './list-navigation';
import { TEXT } from './text';

interface Props {
  /** 今の遊ぶ人が終わらせたことのあるレッスン（「クリア」の印を付ける）。 */
  readonly cleared: ReadonlySet<LessonStageId>;
  readonly onStart: (lesson: LessonNumber) => void;
  readonly onHome: () => void;
}

export function LessonListScreen({ cleared, onStart, onHome }: Props) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    buttons.current[0]?.focus();
  }, []);

  return (
    <section class="screen lessons">
      <h2>{TEXT.lessons.title}</h2>
      <ol class="lesson-list">
        {LESSONS.map((lesson, index) => (
          <li key={lesson.number} class="lesson-row">
            <button
              type="button"
              class="lesson-choice"
              ref={(el) => {
                buttons.current[index] = el;
              }}
              onClick={() => {
                onStart(lesson.number);
              }}
              onKeyDown={(event) => {
                const next = moveIndex(event.key, index, LESSONS.length);
                if (next === null) return;
                event.preventDefault();
                buttons.current[next]?.focus();
              }}
            >
              <span class="lesson-number">{lesson.number}</span>
              <span class="lesson-name">{TEXT.lessons.names[lesson.number]}</span>
            </button>
            {cleared.has(lesson.stageId) && <span class="cleared">{TEXT.lessons.cleared}</span>}
          </li>
        ))}
      </ol>
      <button type="button" onClick={onHome}>
        {TEXT.backHome}
      </button>
    </section>
  );
}
