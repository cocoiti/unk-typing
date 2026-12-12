---
status: accepted
domain: platform
summary: main の CI が通ったときだけ、その CI でテストした dist をそのまま GitHub Pages に出す
related: [docs/spec/platform.md, .github/workflows/ci.yml, README.md]
---

# main の CI が通ったときだけ、その CI でテストした dist をそのまま GitHub Pages に出す

## 背景

MVP の Issue がそろい、GitHub Pages（`https://cocoiti.github.io/unk-typing/`）への公開を始める。公開してよいことは人間の決定（2026-12-12）。テストを通ったものだけを、手作業なしで出したい。

## 決定

- `.github/workflows/ci.yml` の `ci` ジョブの最後（E2E のあと）で、`main` への push のときだけ `actions/upload-pages-artifact` で `dist` を上げ、`deploy` ジョブ（`needs: ci`）が `actions/deploy-pages` で公開する。別のワークフローに分けない。
- `pages: write`・`id-token: write` は `deploy` ジョブにだけ付け、ワークフロー全体は `contents: read` のまま。秘密の値は使わない（`GITHUB_TOKEN` と OIDC だけ）。
- `deploy` には `concurrency: pages`（`cancel-in-progress: false`）を付ける。PR と fork の PR では `if` の条件で動かない。
- deploy が落ちても前に出したものが残る。やり直しは Actions の再実行。
- リポジトリの Pages の設定（Source: GitHub Actions）は、マージの直前に product-owner が行う。

## 却下した案

- `gh-pages` ブランチに push する: リポジトリへの書きこみの権限と、ビルドの出力の履歴が増える。
- 別のワークフローでビルドし直して出す: テストしたものとちがうものが出るおそれがある。
- 手で公開する: 忘れる、main とずれる。

## 影響

- `docs/spec/platform.md`「公開とリポジトリ」、`.github/workflows/ci.yml`、README。
- tech-stack の ADR の「CI は GitHub がホストする runner」に沿う。置き換える ADR はない。
