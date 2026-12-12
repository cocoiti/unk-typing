// キーボードの絵（docs/spec/lessons.md「用語」）。お題のキー・まちがえて押したキー・ホームポジションを示す。
// まちがいは色と ✕ の形の両方で示す（presentation.md「打ったときの見た目」）。
import { keyLabel } from './key-label';

export type KeyMark = 'home' | 'target' | 'wrong';

const SIZE = 40;
const UNIT = 44;

/** 段ごとのキーと、左はしのずれ（キーの幅の何こ分か）。 */
const ROWS: readonly (readonly [number, string])[] = [
  [0, '1234567890-'],
  [0.5, 'qwertyuiop'],
  [0.75, 'asdfghjkl;'],
  [1.25, 'zxcvbnm'],
];

interface KeyShape {
  readonly key: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
}

const SPACE_ROW = ROWS.length;

const KEYS: readonly KeyShape[] = [
  ...ROWS.flatMap(([offset, keys], row) =>
    Array.from(keys, (key, i) => ({ key, x: (offset + i) * UNIT, y: row * UNIT, width: SIZE })),
  ),
  { key: ' ', x: 3 * UNIT, y: SPACE_ROW * UNIT, width: 6 * UNIT - (UNIT - SIZE) },
];

const WIDTH = 11 * UNIT;
const HEIGHT = (SPACE_ROW + 1) * UNIT;

interface Props {
  /** 示すキーと示し方。ほかのキーはふつうに描く。 */
  readonly marks: ReadonlyMap<string, KeyMark>;
  /** 絵が示していることを読み上げることば。 */
  readonly label: string;
}

export function Keyboard({ marks, label }: Props) {
  return (
    <svg class="keyboard" viewBox={`-2 -2 ${String(WIDTH + 4)} ${String(HEIGHT + 4)}`} role="img" aria-label={label}>
      {KEYS.map(({ key, x, y, width }) => {
        const mark = marks.get(key);
        return (
          <g key={key} class={mark ? `key ${mark}` : 'key'} data-key={key} data-mark={mark}>
            <rect x={x} y={y} width={width} height={SIZE} rx="6" />
            <text x={x + width / 2} y={y + SIZE / 2} dy="0.35em" text-anchor="middle">
              {keyLabel(key)}
            </text>
            {mark === 'wrong' && <path class="cross" d={`M${String(x + 4)} ${String(y + 4)} l10 10 m0 -10 l-10 10`} />}
          </g>
        );
      })}
    </svg>
  );
}
