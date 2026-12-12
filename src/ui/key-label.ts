// キーを画面に出すときの書き方（docs/spec/presentation.md「画面のことば」: 打つキーを示す英字はそのまま英字で出す）。
import { TEXT } from './text';

/** 英字は大文字、スペースは「スペース」、ほかの文字はそのまま。 */
export function keyLabel(key: string): string {
  return key === ' ' ? TEXT.lesson.space : key.toUpperCase();
}
