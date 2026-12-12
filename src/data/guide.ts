// 案内役のキャラクター（docs/spec/presentation.md「案内役のキャラクター」）。
// 名前を変えるときは、この定数と SPEC の 1 か所を直す。

/** 案内役の名前。画面の名前の札と、絵の alt に使う。 */
export const GUIDE_NAME = 'ぽてぴ';

/** 案内役の表情。絵は src/assets/guide/ に 1 つずつある。 */
export type GuideFace = 'normal' | 'happy' | 'cheer';
