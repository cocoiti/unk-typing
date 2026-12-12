// 1 回のキーで、合っていた・まちがいのどちらの効果音を鳴らすか（docs/spec/presentation.md「音」）。
// きほんの練習（lesson.ts）とゲーム（game.ts）の、押す前と押したあとの状態を比べる。
import type { PressResult } from './romaji';

/** レッスンとゲームの状態のうち、比べるところ。じゅんびの画面にはミスの数がない。 */
type Progress = { readonly phase: 'ready' } | { readonly phase: 'typing' | 'done'; readonly misses: number };

/**
 * 打っている最中に押したキーが、合っていた（correct）か、まちがい（miss）か。
 * 打っている最中でない（じゅんびの画面のスペースキー、終わったあと）・何も変わらなかったときは null。
 */
export function pressResultOf(before: Progress, after: Progress): PressResult | null {
  if (before === after || before.phase !== 'typing' || after.phase === 'ready') return null;
  return after.misses > before.misses ? 'miss' : 'correct';
}
