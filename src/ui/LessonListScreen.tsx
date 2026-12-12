// レッスンの一覧（docs/spec/lessons.md「レッスンの一覧」）。どのレッスンも最初から選べる。マウス・タッチでも、矢印キーと Enter でも選べる。
import { useEffect, useRef } from 'preact/hooks';
import { LESSONS, type LessonNumber } from '../data/lessons';
import type { PlayerRecords } from '../storage/records';
import { moveIndex } from './list-navigation';
import { MedalBadge } from './MedalBadge';
import { TEXT } from './text';

interface Props {
  /** 今の遊ぶ人の記録。記録のあるレッスンに「クリア」の印と、持っているメダルを付ける。 */
  readonly records: PlayerRecords;
  readonly onStart: (lesson: LessonNumber) => void;
  readonly onHome: () => void;
}

export function LessonListScreen({ records, onStart, onHome }: Props) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    buttons.current[0]?.focus();
  }, []);

  return (
    <section class="screen lessons">
      <h2>{TEXT.lessons.title}</h2>
      <ol class="lesson-list" style={{ '--rows': String(Math.ceil(LESSONS.length / 2)) }}>
        {LESSONS.map((lesson, index) => {
          const medal = records[lesson.stageId]?.medal;
          return (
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
              {medal && (
                <>
                  <span class="cleared">{TEXT.lessons.cleared}</span>
                  <MedalBadge medal={medal} />
                </>
              )}
            </li>
          );
        })}
      </ol>
      <button type="button" onClick={onHome}>
        {TEXT.backHome}
      </button>
    </section>
  );
}
