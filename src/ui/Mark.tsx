// 目じるしの絵（docs/spec/presentation.md「案内役のキャラクター」の目じるしの決まり）。
// このプロダクトのために画像生成で作ったオリジナルの絵（src/assets/marks/）。alt に名前（「ねこ」など）を持つ。
import airplane from '../assets/marks/airplane.webp';
import apple from '../assets/marks/apple.webp';
import bear from '../assets/marks/bear.webp';
import bread from '../assets/marks/bread.webp';
import cat from '../assets/marks/cat.webp';
import fish from '../assets/marks/fish.webp';
import riceball from '../assets/marks/riceball.webp';
import train from '../assets/marks/train.webp';
import type { MarkId } from '../domain/marks';
import { TEXT } from './text';

const IMAGES: Readonly<Record<MarkId, string>> = { cat, bread, train, fish, apple, airplane, bear, riceball };

export function Mark({ mark, size = 48 }: { readonly mark: MarkId; readonly size?: number }) {
  return <img class="mark" src={IMAGES[mark]} width={size} height={size} alt={TEXT.marks[mark]} data-mark={mark} />;
}
