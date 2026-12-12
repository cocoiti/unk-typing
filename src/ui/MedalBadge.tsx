// メダルの部品（docs/spec/records.md「メダル」）。結果の画面・レッスンの一覧・「きろく」の画面・ゲームのステージの一覧が同じものを使う。
// 絵は仮の SVG（色のちがう丸）。名前（どう・ぎん・きん）を文字で添える。
import type { Medal } from '../domain/records';
import { TEXT } from './text';

const COLORS: Readonly<Record<Medal, string>> = {
  bronze: '#c8803c',
  silver: '#b8bcc4',
  gold: '#f4c430',
};

export function MedalBadge({ medal, size = 28 }: { readonly medal: Medal; readonly size?: number }) {
  return (
    <span class="medal" data-medal={medal}>
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <circle cx="16" cy="16" r="13" fill={COLORS[medal]} stroke="#2b2b2b" stroke-width="2" />
        <circle cx="16" cy="16" r="8" fill="none" stroke="#ffffff" stroke-width="2" />
      </svg>
      <span class="medal-name">{TEXT.medals[medal]}</span>
    </span>
  );
}
