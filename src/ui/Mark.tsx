// 目じるしの絵（docs/spec/presentation.md「案内役のキャラクター」の目じるしの決まり）。このプロダクトのために描いたオリジナルの絵。
import type { JSX } from 'preact';
import type { MarkId } from '../domain/marks';
import { TEXT } from './text';

const LINE = '#2b2b2b';

const DRAWINGS: Readonly<Record<MarkId, JSX.Element>> = {
  cat: (
    <g stroke={LINE} stroke-width="2" stroke-linejoin="round">
      <path d="M10 20 L12 6 L21 14 Z M38 20 L36 6 L27 14 Z" fill="#f4a340" />
      <circle cx="24" cy="27" r="15" fill="#f4a340" />
      <circle cx="18" cy="25" r="2" fill={LINE} stroke="none" />
      <circle cx="30" cy="25" r="2" fill={LINE} stroke="none" />
      <path d="M21 31 Q24 34 27 31" fill="none" />
    </g>
  ),
  rabbit: (
    <g stroke={LINE} stroke-width="2">
      <ellipse cx="17" cy="12" rx="4" ry="10" fill="#ffffff" />
      <ellipse cx="31" cy="12" rx="4" ry="10" fill="#ffffff" />
      <circle cx="24" cy="30" r="13" fill="#ffffff" />
      <circle cx="19" cy="28" r="2" fill={LINE} stroke="none" />
      <circle cx="29" cy="28" r="2" fill={LINE} stroke="none" />
      <circle cx="24" cy="33" r="2" fill="#f48fb1" stroke="none" />
    </g>
  ),
  fish: (
    <g stroke={LINE} stroke-width="2" stroke-linejoin="round">
      <path d="M34 24 L45 14 L45 34 Z" fill="#4fa3e0" />
      <ellipse cx="21" cy="24" rx="16" ry="11" fill="#4fa3e0" />
      <circle cx="13" cy="22" r="2.5" fill={LINE} stroke="none" />
      <path d="M22 17 Q26 24 22 31" fill="none" />
    </g>
  ),
  apple: (
    <g stroke={LINE} stroke-width="2" stroke-linejoin="round">
      <path d="M24 14 Q34 8 39 18 Q44 32 32 41 Q28 44 24 41 Q20 44 16 41 Q4 32 9 18 Q14 8 24 14 Z" fill="#e5483f" />
      <path d="M24 14 L25 5" fill="none" />
      <path d="M26 8 Q33 3 36 8 Q31 12 26 8 Z" fill="#5cb85c" />
    </g>
  ),
  riceball: (
    <g stroke={LINE} stroke-width="2" stroke-linejoin="round">
      <path d="M24 6 Q28 6 34 16 L42 31 Q45 40 36 41 L12 41 Q3 40 6 31 L14 16 Q20 6 24 6 Z" fill="#ffffff" />
      <rect x="15" y="29" width="18" height="12" fill="#264d3b" />
    </g>
  ),
  rocket: (
    <g stroke={LINE} stroke-width="2" stroke-linejoin="round">
      <path d="M17 30 L9 40 L18 38 Z M31 30 L39 40 L30 38 Z" fill="#e5483f" />
      <path d="M24 4 Q34 12 32 32 L16 32 Q14 12 24 4 Z" fill="#e8e8f0" />
      <circle cx="24" cy="18" r="4" fill="#4fa3e0" />
      <path d="M20 32 L24 44 L28 32 Z" fill="#f4c430" />
    </g>
  ),
  car: (
    <g stroke={LINE} stroke-width="2" stroke-linejoin="round">
      <path d="M6 32 L6 24 L14 23 L19 14 L32 14 L37 23 L42 24 L42 32 Z" fill="#f4c430" />
      <path d="M21 17 L30 17 L33 23 L18 23 Z" fill="#bfe3ff" />
      <circle cx="15" cy="33" r="5" fill={LINE} />
      <circle cx="33" cy="33" r="5" fill={LINE} />
    </g>
  ),
  chick: (
    <g stroke={LINE} stroke-width="2" stroke-linejoin="round">
      <circle cx="24" cy="26" r="16" fill="#ffd84d" />
      <path d="M22 4 Q24 10 24 10 Q26 4 28 6" fill="none" />
      <circle cx="18" cy="23" r="2" fill={LINE} stroke="none" />
      <circle cx="30" cy="23" r="2" fill={LINE} stroke="none" />
      <path d="M20 28 L28 28 L24 33 Z" fill="#f4893a" />
    </g>
  ),
};

/** 目じるしの絵。名前（「ねこ」など）を読み上げ用に持つ。 */
export function Mark({ mark, size = 48 }: { readonly mark: MarkId; readonly size?: number }) {
  return (
    <svg class="mark" width={size} height={size} viewBox="0 0 48 48" role="img" aria-label={TEXT.marks[mark]}>
      {DRAWINGS[mark]}
    </svg>
  );
}
