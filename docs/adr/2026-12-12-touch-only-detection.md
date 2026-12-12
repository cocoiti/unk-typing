---
status: accepted
domain: platform
summary: タッチだけの端末は (pointer: coarse) and (hover: none) が真で (any-pointer: fine) が偽のときとし、開いたときに 1 回だけ見分け、見分けられないときは案内を出さない
related: [docs/spec/platform.md, src/ui/touch-only.ts, src/ui/FirstScreen.tsx, e2e/platform.spec.ts]
---

# タッチだけの端末は CSS のメディア特性（pointer・hover・any-pointer）で見分ける

## 背景

PLAT-11・12 は、タッチだけで操作する端末の最初の画面に「キーボードを つないで あそんでね」を出し、マウスが使える端末では出さないことを求める。案内は先へ進むことを止めない（ADR physical-keyboard-only）。見分け方を決める必要があった。キーボードがつながっているかは、ブラウザから確かめる方法がない。

## 決定

- `matchMedia('(pointer: coarse) and (hover: none)')` が真で、`matchMedia('(any-pointer: fine)')` が偽のときだけ「タッチだけ」とする（src/ui/touch-only.ts の isTouchOnly）。
- matchMedia がない・例外を投げたときは「タッチだけではない」にする。案内は出すだけなので、まちがえて出さないほうを選ぶ。
- 最初の画面を開いたときに 1 回だけ見分ける。開いているあいだにマウスをつないでも出し直さない。
- E2E は init script で window.matchMedia を差しかえて条件を作る。Playwright の isMobile は Chromium だけで、メディアクエリへの出方が版によって違うため使わない。

## 却下した案

- User-Agent の文字列で見分ける: iPadOS の Safari はパソコンと同じ文字列を名のり、見分けられない。文字列の形も変わりつづける。
- `'ontouchstart' in window`・`navigator.maxTouchPoints > 0`: タッチ画面つきのノートパソコンや、トラックパッドつきキーボードをつないだタブレットでも真になり、マウスが使える端末に案内が出る（PLAT-12 に反する）。
- (pointer: coarse) だけを見る: 主なポインターしか見ないので、マウスもつないだタブレットで案内が出る。any-pointer で細かいポインターがあるかも見る。
- 入力の欄を置いてキーボードの有無を確かめる: 物理キーボードをつないだかはブラウザから分からず、遊ぶ前に余計な操作がいる。

## 影響

- PLAT-11・12（e2e/platform.spec.ts）、isTouchOnly の単体テスト（src/ui/touch-only.test.ts）。
- キーボードもマウスもないタブレットにキーボードだけをつないだときは、案内は出たままになる。案内は進むことを止めないので、そのまま遊べる。
