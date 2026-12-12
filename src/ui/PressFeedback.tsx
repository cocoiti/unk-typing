// 打ったときの見た目（docs/spec/presentation.md「打ったときの見た目」）。
// 合っていたら緑とチェックの記号、まちがいならだいだいと × の記号で、色だけでなく記号でも分かるようにする。
// ゆれ・とびはねは記号の中だけの小さな動きで、端末の「動きを減らす」では止める（app.css）。
import type { PressResult } from '../domain/romaji';
import { TEXT } from './text';

const SYMBOLS: Readonly<Record<PressResult, string>> = { correct: '✓', miss: '×' };

interface Props {
  /** 直前に打ったキーが合っていたか。まだ打っていなければ null。 */
  readonly result: PressResult | null;
  /** 打った回数。打つたびに動きをやり直すために使う。 */
  readonly count: number;
}

export function PressFeedback({ result, count }: Props) {
  if (result === null) return <span class="feedback" aria-hidden="true" />;
  return (
    <span key={count} class="feedback" data-feedback={result} role="img" aria-label={TEXT.feedback[result]}>
      {SYMBOLS[result]}
    </span>
  );
}
