// 最初の画面（遊ぶ人をつくる画面・えらぶ画面）の枠。案内役と、タッチだけの端末への案内を横に置く。
// 案内は出すだけで、つくる・えらぶ操作は止めない（docs/spec/platform.md「対応する端末と入力」、ADR physical-keyboard-only）。
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { Guide } from './Guide';
import { TEXT } from './text';
import { isTouchOnlyBrowser } from './touch-only';

export function FirstScreen({ children }: { readonly children: ComponentChildren }) {
  // 開いたときに 1 回だけ見分ける。
  const [touchOnly] = useState(isTouchOnlyBrowser);
  return (
    <div class="first-screen">
      <div class="first-side">
        <Guide scene="first" showName />
        {touchOnly && (
          <p class="keyboard-notice" role="note" data-testid="keyboard-notice">
            {TEXT.platform.connectKeyboard}
          </p>
        )}
      </div>
      {children}
    </div>
  );
}
