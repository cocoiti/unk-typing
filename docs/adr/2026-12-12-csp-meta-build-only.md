---
status: accepted
domain: platform
summary: CSP は本番ビルドの index.html の meta にだけ入れ、行き先は 'self' に閉じ、style 属性の文字列を使わない
related: [docs/spec/platform.md, vite.config.ts, eslint.config.js, e2e/dist.spec.ts, e2e/app.spec.ts]
---

# CSP は本番ビルドの index.html の meta にだけ入れ、行き先は 'self' に閉じ、style 属性の文字列を使わない

## 背景

PLAT-17 は、配られる HTML に CSP の meta を置き、公開元以外からの読み込みと通信をブラウザに止めさせることを求める。GitHub Pages は応答のヘッダーを設定できないので、CSP は HTML の meta で渡すしかない。一方、Vite の開発サーバーは CSS を `<style>` で差しこみ、HMR のためにインラインのスクリプトを使うので、厳しい CSP があると動かない。

## 決定

- CSP は Vite のプラグイン（`apply: 'build'` の `transformIndexHtml`）で、本番ビルドの index.html の head の先頭にだけ入れる。開発サーバーには入れない。
- 値は `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; media-src 'self'; connect-src 'self'; base-uri 'self'; form-action 'none'`。`'unsafe-inline'`・`'unsafe-eval'`・外のホストは許さない。img の `data:` は Vite が小さい SVG を埋め込むためにだけ許す。
- 見た目は CSS ファイルのクラスか、Preact の style オブジェクト（DOM の `el.style` 経由で CSP に止められない）で行う。JSX の `style="..."` の文字列は ESLint の `no-restricted-syntax` で止める。
- E2E は本番ビルドに流すので、CSP つきで確かめる。dist の CSP の中身は `e2e/dist.spec.ts` で、実際に止まることとコンソールの違反が 0 件であることは `e2e/app.spec.ts` で見る。
- vite preview と開発サーバーは `appType: 'mpa'` にし、ないファイルに index.html でなく 404 を返す（GitHub Pages と同じにし、読み込みの失敗を E2E で見えるようにする）。

## 却下した案

- 開発サーバーにも CSP を入れる: Vite の style の差しこみと HMR が止まり、開発ができない。
- `style-src 'unsafe-inline'` を許す: style 属性の文字列が書けて楽になるが、差しこまれた style で見た目を乗っ取る道が残る。style オブジェクトで足りる。
- index.html に CSP を手で書く: 開発サーバーにも効いてしまう。
- CSP の検査を Vitest に置く: CI の順で build の前に流れ、dist がなくて落ちる。

## 影響

- PLAT-2・PLAT-6・PLAT-17。`vite.config.ts`、`eslint.config.js`、`e2e/dist.spec.ts`、`e2e/app.spec.ts`。
- 後続の画面の Issue は、インラインの `<script>`・`<style>`・style 属性の文字列・外の URL を使えない。音は Web Audio API で合成するので `media-src` は `'self'` のままでよい。
