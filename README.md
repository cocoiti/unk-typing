# unk-typing

小学生向けのタッチタイピングのゲーム。ブラウザで動き、GitHub Pages で公開する。

ホームポジションの練習から、ローマ字でことばを打つゲーム、記録を残して伸びを見るところまでをあつかう。

## 開発

Node は `.nvmrc` の版（26）を使う。

```sh
npm ci
npm run dev         # 開発サーバー（CSP の meta は入らない）
npm run typecheck   # 型の検査
npm run lint        # ESLint
npm test            # 単体テスト（Vitest）
npm run build       # 本番ビルド（dist/、base は /unk-typing/）
npx playwright install chromium
npm run test:e2e    # 本番ビルドを vite preview で /unk-typing/ の下に配り、Playwright を流す
```

`test:e2e` のポートは既定で 4173。ほかで使っているときは `E2E_PORT=3105 npm run test:e2e` のように変える。

## 公開

公開の URL: https://cocoiti.github.io/unk-typing/

`main` への push で CI が通ると、`dist/` を GitHub Pages に公開する（`.github/workflows/ci.yml` の `deploy`）。PR では動かない。リポジトリの Pages の設定は「Source: GitHub Actions」にする。公開は人の OK のあとに有効にする。

## 絵の出典とライセンス

- 案内役（`src/assets/guide/`）・目じるし（`src/assets/marks/`）・結果の画面のごほうびの にじいろの うんち（`src/assets/reward/`）の絵は、このプロダクトのために作ったオリジナルの絵。画像: FLUX.2 klein 4B で生成。
- 生成に使ったモデル FLUX.2 [klein] 4B（Black Forest Labs）は Apache License 2.0 で公開されている（モデルカード: https://huggingface.co/black-forest-labs/FLUX.2-klein-4B ）。このリポジトリにはモデルを入れず、作った絵だけを入れる。
- メダル・キーボード・手の絵は、このリポジトリの中で描いた SVG。
