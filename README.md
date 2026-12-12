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
