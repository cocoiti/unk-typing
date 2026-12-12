// 案内役のキャラクターと、せりふの吹き出し（docs/spec/presentation.md「案内役のキャラクター」）。
// せりふは出したときに 1 回だけ選び、画面が続くあいだは変えない（じゅんびで出したせりふは打つあいだも残る）。
// 打つ画面では、打つ文字・キーの表示と重ならないよう、ふつうの並び（重ねる配置を使わない）に置く。
import { createContext } from 'preact';
import { useContext, useState } from 'preact/hooks';
import cheer from '../assets/guide/cheer.webp';
import happy from '../assets/guide/happy.webp';
import normal from '../assets/guide/normal.webp';
import { GUIDE_NAME, type GuideFace } from '../data/guide';
import { createLinePicker, FACE_OF_SCENE, type LinePicker, type LineScene } from '../data/lines';

const FACES: Readonly<Record<GuideFace, string>> = { normal, happy, cheer };

// 結果の画面の表情（happy・cheer）も、ページを開いたときに読みこんでおく。
// 開いたあとで通信が切れても、結果の画面の絵が出る（PLAT-15）。読みこんだ絵は手ばなさないよう、ここで持つ。
const preloaded: HTMLImageElement[] = [];
if (typeof Image !== 'undefined') {
  for (const src of Object.values(FACES)) {
    const image = new Image();
    image.src = src;
    preloaded.push(image);
  }
}

/** せりふの選び手。ページを開いているあいだ 1 つを使い、同じ場面で続けて同じせりふを出さない。 */
export const LinePickerContext = createContext<LinePicker>(createLinePicker(Math.random));

interface Props {
  readonly scene: LineScene;
  /** 最初の画面では、絵のそばに名前の札を出す。 */
  readonly showName?: boolean;
  /** 打つ画面では小さく出す。 */
  readonly compact?: boolean;
}

export function Guide({ scene, showName = false, compact = false }: Props) {
  const pickLine = useContext(LinePickerContext);
  const [line] = useState(() => pickLine(scene));
  const face = FACE_OF_SCENE[scene];
  const size = compact ? 72 : 128;
  return (
    <div class={compact ? 'guide-character compact' : 'guide-character'} data-testid="guide-character" data-scene={scene}>
      <div class="guide-figure">
        <img class="guide-image" src={FACES[face]} alt={GUIDE_NAME} width={size} height={size} data-face={face} />
        {showName && (
          <p class="guide-name" data-testid="guide-name">
            {GUIDE_NAME}
          </p>
        )}
      </div>
      <p class="guide-line" data-testid="guide-line">
        {line}
      </p>
    </div>
  );
}
