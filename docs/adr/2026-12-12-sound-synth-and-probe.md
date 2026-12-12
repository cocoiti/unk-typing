---
status: accepted
domain: presentation
summary: 効果音は src/ui/sound.ts の playSound(kind) からだけ Web Audio の発振器で合成し、鳴らそうとした種類を本番のビルドでも window.__unkTyping.soundLog に残す
related: [docs/spec/presentation.md, docs/spec/README.md, src/ui/sound.ts, src/ui/SoundSwitch.tsx, src/storage/sound.ts]
---

# 効果音は playSound だけから合成し、鳴らそうとした種類を本番でも window.__unkTyping に残す

## 背景

SPEC（presentation.md「音」）は、効果音を録音した音のファイルでなくブラウザの中で作る音にし、最初の操作までは鳴らさないと決めている（[2026-12-12-guide-character-images](2026-12-12-guide-character-images.md) の「音は効果音だけで、ブラウザの中で合成する」）。テストの決まり（spec/README.md）は、実際の音ではなく「どの種類の効果音を鳴らそうとしたか」をテストから見ると決めていて、E2E は本番のビルドに対して流す。

## 決定

- 音は `src/ui/sound.ts` の `playSound(kind)` からだけ鳴らす。種類は correct・miss・finish・reward の 4 つ。ほかの場所で AudioContext や OscillatorNode を作らない。
- 音は OscillatorNode と GainNode だけで作り、どの音も止める時刻を決めて予約する（鳴りつづける音を作らない）。長さは 0.5 秒以内（reward は 1 秒以内）、大きさは 0.2 以下。
- AudioContext は最初に `playSound` を呼んだとき（遊ぶ人がキーを打ったあと）に 1 つだけ作る。作れなければ作り直さず、鳴らすときの例外も外に出さず、音なしで続ける。
- 音のスイッチが「あり」のとき、鳴らそうとした種類を `window.__unkTyping.soundLog` に足し、AudioContext を作ったかを `audioCreated` に入れる。本番のビルドにも置く。入れるのはこの 2 つだけで、遊ぶ人の情報を入れない。soundLog は 1000 個までにする。
- 音のスイッチの状態は `src/storage/sound.ts`（キー `unk-typing:v1:sound`、値 `"on"`・`"off"`）に保存し、App が起動時に読んで `setSoundEnabled` で `playSound` に伝える。

## 却下した案

- 録音した音のファイル: ライセンスとサイズ（前の ADR のとおり）。
- テスト用のビルドだけに window.__unkTyping を置く: E2E は公開するのと同じ本番のビルドに流す決まりで、ビルドを分けると公開するものを確かめられない。
- E2E で AudioContext をにせものに差しかえて呼ばれた回数を見る: スイッチが「なし」のときに鳴らそうとしたかと、作れないときの扱いを区別できず、Web Audio の呼び方にテストがしばられる。
- 画面ごとに AudioContext を作る: ブラウザが作れる数に上限があり、最初の操作の前に作ってしまうおそれがある。

## 影響

- LOOK-10〜19。`src/ui/sound.ts`、`src/ui/SoundSwitch.tsx`、`src/ui/App.tsx`、`src/ui/LessonScreen.tsx`、`src/ui/GameScreen.tsx`、`src/domain/press.ts`。
- window.__unkTyping に項目を足すときは、遊ぶ人の情報でないことをこの ADR に照らして確かめる。
