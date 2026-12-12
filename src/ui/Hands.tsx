// 手の絵（docs/spec/lessons.md「用語」「指の使い分け」）。使う指を色と太い線で示す。このプロダクトのために描いたオリジナルの絵。
import type { Finger } from '../data/lessons';
import { keyLabel } from './key-label';

interface FingerShape {
  readonly finger: Finger;
  readonly x: number;
  readonly top: number;
}

const FINGER_WIDTH = 22;
const PALM_TOP = 90;

/** 親指のほかの 4 本。左手は小指から、右手は人さし指から。top は指先の高さ。 */
const LEFT: readonly FingerShape[] = [
  { finger: 'leftPinky', x: 10, top: 44 },
  { finger: 'leftRing', x: 36, top: 22 },
  { finger: 'leftMiddle', x: 62, top: 12 },
  { finger: 'leftIndex', x: 88, top: 24 },
];
const RIGHT: readonly FingerShape[] = [
  { finger: 'rightIndex', x: 210, top: 24 },
  { finger: 'rightMiddle', x: 236, top: 12 },
  { finger: 'rightRing', x: 262, top: 22 },
  { finger: 'rightPinky', x: 288, top: 44 },
];

interface Props {
  /** 示す指。 */
  readonly active: ReadonlySet<Finger>;
  /** 指先に書くキー（じゅんびの画面のホームポジション）。 */
  readonly tips?: Partial<Readonly<Record<Finger, string>>>;
  /** 絵が示していることを読み上げることば。 */
  readonly label: string;
}

export function Hands({ active, tips = {}, label }: Props) {
  function finger({ finger: name, x, top }: FingerShape) {
    const on = active.has(name);
    const tip = tips[name];
    return (
      <g key={name} class={on ? 'finger active' : 'finger'} data-finger={name} data-active={on ? 'true' : undefined}>
        <rect x={x} y={top} width={FINGER_WIDTH} height={PALM_TOP - top + 20} rx={FINGER_WIDTH / 2} />
        {on && <circle class="tip-mark" cx={x + FINGER_WIDTH / 2} cy={top - 8} r="5" />}
        {tip !== undefined && (
          <text x={x + FINGER_WIDTH / 2} y={top + 16} text-anchor="middle">
            {keyLabel(tip)}
          </text>
        )}
      </g>
    );
  }

  return (
    <svg class="hands" viewBox="0 0 320 170" role="img" aria-label={label}>
      <g class="hand left">
        <rect class="palm" x="6" y={PALM_TOP} width="108" height="72" rx="28" />
        <ellipse class="thumb" cx="122" cy="112" rx="11" ry="24" transform="rotate(40 122 112)" />
        {LEFT.map(finger)}
      </g>
      <g class="hand right">
        <rect class="palm" x="206" y={PALM_TOP} width="108" height="72" rx="28" />
        <ellipse class="thumb" cx="198" cy="112" rx="11" ry="24" transform="rotate(-40 198 112)" />
        {RIGHT.map(finger)}
      </g>
    </svg>
  );
}
