---
status: accepted
domain: cross
summary: Vite + TypeScript + Preact で静的サイトを作り、Vitest と Playwright で確かめ、保存は localStorage にする
related: [docs/spec/README.md, docs/spec/platform.md, docs/spec/records.md]
---

# Vite + TypeScript + Preact で静的サイトを作り、Vitest と Playwright で確かめ、保存は localStorage にする

## 背景

人間の決定（concept.md）は「GitHub Pages で動く静的なサイト」「記録は端末の中だけ」までで、使う技術は product-owner が決めることになっている。画面は 10 種類ほど（遊ぶ人・ホーム・一覧・練習・ゲーム・結果・きろく）あり、判定や得点は画面と切り離して確かめたい。開発は Issue ごとに別の worker が進める。

## 決定

- ビルドは Vite、言語は TypeScript（strict）。出力は `dist/` の静的なファイルで、`base` は `/unk-typing/`。
- 画面は Preact（関数コンポーネントと hooks）。状態管理・ルーターのライブラリは入れず、画面の切り替えはアプリの状態で持つ（URL は 1 つ）。
- 判定・出題・得点・記録の入れかえは、DOM に触らない純粋な関数として `src/` の画面と別の場所に置き、Vitest で確かめる。
- 画面の振る舞いは Playwright で、本番のビルドを `/unk-typing/` の下で配って確かめる。
- 保存は localStorage。キーに版の番号を入れ、読めない値は「記録なし」として扱う。
- フォント・絵・音を外から読み込まない。絵は SVG をリポジトリに入れ、音は Web Audio API で合成する。
- CI は GitHub Actions（GitHub がホストする runner）で、型の検査・lint・単体テスト・ビルド・E2E を流す。

## 却下した案

- フレームワークなし（素の TypeScript と DOM）: 依存は減るが、画面の数と状態（今の遊ぶ人・進み具合）に対して書き方が worker ごとにばらつく。
- React: 書き方は同じだが配るサイズが大きい。学校の回線と古めの端末を考え、小さい Preact にした。
- IndexedDB: 記録は小さく（遊ぶ人 6 人 × ステージ 16 × 10 回分）、同期の API で足りる。
- ゲーム用のエンジン（Phaser など）: 文字と DOM が中心で、キャンバスの描画は要らない。

## 影響

- Node のビルドが要る。GitHub Pages へは Actions でビルドした `dist/` を出す（公開は人の OK のあと）。
- 依存は Vite・TypeScript・Preact・Vitest・Playwright と lint の道具にとどめる。足すときは Issue で理由を書く。
