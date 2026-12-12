// メダルの部品（docs/spec/records.md「メダル」）。結果の画面・レッスンの一覧・「きろく」の画面・ゲームのステージの一覧が同じものを使う。
// 絵は SVG。色だけでなく、名前（どう・ぎん・きん）の字を絵の横に入れる。色は app.css のクラス（colors.ts の色）。
// SVG の中には字を入れない（<text> の字は aria-hidden でも innerText に出て、名前が 2 回読めてしまう）。
import type { Medal } from '../domain/records';
import { TEXT } from './text';

export function MedalBadge({ medal, size = 32 }: { readonly medal: Medal; readonly size?: number }) {
  const name = TEXT.medals[medal];
  return (
    <span class="medal" data-medal={medal}>
      <svg class={`medal-image ${medal}`} width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
        <path class="medal-ribbon" d="M12 2 L20 14 L28 2 Z" />
        <circle class="medal-disc" cx="20" cy="24" r="14" />
        <circle class="medal-ring" cx="20" cy="24" r="10.5" />
      </svg>
      <span class="medal-name">{name}</span>
    </span>
  );
}
