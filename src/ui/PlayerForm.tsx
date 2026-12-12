// 遊ぶ人をつくる画面と、ニックネーム・目じるしを変える画面（docs/spec/players.md）。入力欄はニックネームと目じるしだけ。
import { useEffect, useRef, useState } from 'preact/hooks';
import { FIRST_MARK, MARK_IDS, type MarkId } from '../domain/marks';
import type { PlayerError } from '../domain/players';
import { Mark } from './Mark';
import { TEXT } from './text';

interface Props {
  readonly title: string;
  readonly initialNickname?: string;
  readonly initialMark?: MarkId;
  /** 決まりに合えば保存して null、合わなければ理由を返す。 */
  readonly onSubmit: (nickname: string, mark: MarkId) => PlayerError | null;
  /** ない（ほかに遊ぶ人がいない）ときは「やめる」を出さない。 */
  readonly onCancel?: (() => void) | undefined;
}

export function PlayerForm({ title, initialNickname = '', initialMark = FIRST_MARK, onSubmit, onCancel }: Props) {
  const [nickname, setNickname] = useState(initialNickname);
  const [mark, setMark] = useState<MarkId>(initialMark);
  const [error, setError] = useState<PlayerError | null>(null);
  const input = useRef<HTMLInputElement>(null);

  // 開いたら、すぐにニックネームを打てるようにする。
  useEffect(() => {
    input.current?.focus();
  }, []);

  function submit(event: Event) {
    event.preventDefault();
    setError(onSubmit(nickname, mark));
  }

  return (
    <section class="screen player-form">
      <h2>{title}</h2>
      <p class="guide">{TEXT.form.guide}</p>
      <form onSubmit={submit} noValidate>
        <label class="field">
          <span class="field-label">{TEXT.form.nickname}</span>
          <input
            type="text"
            name="nickname"
            value={nickname}
            autocomplete="off"
            spellcheck={false}
            ref={input}
            aria-invalid={error !== null}
            aria-describedby={error ? 'player-form-error' : undefined}
            onInput={(event) => {
              setNickname(event.currentTarget.value);
            }}
          />
        </label>
        {error && (
          <p id="player-form-error" class="error" role="alert">
            {TEXT.playerErrors[error]}
          </p>
        )}
        <fieldset class="mark-choices">
          <legend>{TEXT.form.mark}</legend>
          {MARK_IDS.map((id) => (
            <label key={id} class="mark-choice">
              <input
                type="radio"
                name="mark"
                value={id}
                checked={mark === id}
                aria-label={TEXT.marks[id]}
                onChange={() => {
                  setMark(id);
                }}
              />
              <Mark mark={id} />
            </label>
          ))}
        </fieldset>
        <div class="actions">
          <button type="submit" class="primary">
            {TEXT.form.submit}
          </button>
          {onCancel && (
            <button type="button" onClick={onCancel}>
              {TEXT.cancel}
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
