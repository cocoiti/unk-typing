# ADR の目次: platform

このファイルは scripts/adr-index.py が作る。手で書き換えない。

| ADR | 決定の要点 | 関連 |
|-----|-----------|------|
| [2026-12-12-csp-meta-build-only](../2026-12-12-csp-meta-build-only.md) | CSP は本番ビルドの index.html の meta にだけ入れ、行き先は 'self' に閉じ、style 属性の文字列を使わない | docs/spec/platform.md, vite.config.ts, eslint.config.js, e2e/dist.spec.ts, e2e/app.spec.ts |
| [2026-12-12-deploy-pages-from-ci](../2026-12-12-deploy-pages-from-ci.md) | main の CI が通ったときだけ、その CI でテストした dist をそのまま GitHub Pages に出す | docs/spec/platform.md, .github/workflows/ci.yml, README.md |
| [2026-12-12-physical-keyboard-only](../2026-12-12-physical-keyboard-only.md) | 物理キーボードを前提にし、画面の中のキーボードとオフライン対応は MVP に入れない | docs/spec/platform.md |
| [2026-12-12-touch-only-detection](../2026-12-12-touch-only-detection.md) | タッチだけの端末は (pointer: coarse) and (hover: none) が真で (any-pointer: fine) が偽のときとし、開いたときに 1 回だけ見分け、見分けられないときは案内を出さない | docs/spec/platform.md, src/ui/touch-only.ts, src/ui/FirstScreen.tsx, e2e/platform.spec.ts |
