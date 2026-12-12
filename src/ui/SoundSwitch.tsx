// 音のスイッチ（docs/spec/presentation.md「音」）。どの画面でも右上（見出しの横）に出し、今の状態を「おと あり」「おと なし」の字で出す。
// ページの最後に置き、Tab の順では画面の操作のあとにする（PLAT-16）。見た目の位置は app.css で右上にする。
// Enter とクリックで切りかえる。打つ画面ではスペースキーは打つためのキーなので、選択の位置にあっても切りかえない。
// 絵は SVG。字は SVG の中に入れない（<text> の字は innerText に出て、2 回読めてしまう）。
import { TEXT } from './text';

interface Props {
  readonly on: boolean;
  readonly onToggle: () => void;
  /** true ならスペースキーで切りかえない（打つ画面）。 */
  readonly ignoreSpace: boolean;
}

export function SoundSwitch({ on, onToggle, ignoreSpace }: Props) {
  // ボタンはスペースキーを離したときに押される。打つ画面では押す前に止める。
  const stopSpace = (event: KeyboardEvent) => {
    if (ignoreSpace && event.key === ' ') event.preventDefault();
  };
  return (
    <button
      type="button"
      class="small sound-switch"
      aria-pressed={on}
      data-sound={on ? 'on' : 'off'}
      onClick={onToggle}
      onKeyDown={stopSpace}
      onKeyUp={stopSpace}
    >
      <svg class="sound-icon" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
        <path class="sound-speaker" d="M3 9 H7 L12 4 V20 L7 15 H3 Z" />
        {on ? (
          <path class="sound-waves" d="M15 9 Q17 12 15 15 M18 6 Q22 12 18 18" />
        ) : (
          <path class="sound-mute" d="M15 9 L21 15 M21 9 L15 15" />
        )}
      </svg>
      <span>{on ? TEXT.sound.on : TEXT.sound.off}</span>
    </button>
  );
}
