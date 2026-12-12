# ADR

## 目的

SPEC（[../spec/README.md](../spec/README.md)）は「今どう振る舞うか」を書く。ADR は「なぜそうしたか」を書く。

## 読み方

1. このファイルの下にあるドメインの一覧を読む。
2. 対象の SPEC の領域と cross の目次（`docs/adr/index/<ドメイン>.md`）だけを読む。
3. 目次の「関連」が今の作業に合う行の ADR だけを開く。

`index/inactive.md`（置き換え済み・廃止・取り下げ）は普段は読まない。決定の経緯を追うときだけ開く。

## 書く基準

次の両方にあてはまるものだけを書く。

- 決定が済んでいる。
- 半年後にその決定を変える人が、当時の制約と却下した案を知る必要がある。

実装の細かいことや、SPEC の言い換えは書かない。

## 書き方

- 1 決定 1 ファイル。ファイル名は `docs/adr/<YYYY-MM-DD>-<短い英語の名前>.md`。
- 先頭の frontmatter に次を書く。
  - `status`: `accepted` / `superseded` / `deprecated` / `withdrawn`
  - `domain`: SPEC の領域のファイル名から `.md` を除いたもの（例: `romaji-input`）。領域をまたぐものは `cross`
  - `summary`: 決定の要点（1 文）
  - `related`: 関連する SPEC のファイルやコードの場所
- 節は「# <決定の要点>」「背景」「決定」「却下した案」「影響」。全体で 40 行程度。
- 人間が決めたことを書く ADR には「人間の決定」と書く。人が直接決めたものだけをそう書く。

```markdown
---
status: accepted
domain: romaji-input
summary: 判定はキーの位置ではなく、キーが出す文字で行う
related: [docs/spec/romaji-input.md]
---

# 判定はキーの位置ではなく、キーが出す文字で行う

## 背景

## 決定

## 却下した案

## 影響
```

### 追記型

- ADR は追記型である。承認済み（`accepted`）の ADR の本文は書き換えない。既存の ADR で変えてよいのは、frontmatter の `status` と `superseded_by` だけ。
- 新しい決定、前の決定に足すこと、前の決定を変えることは、どれも新しい ADR として足す。
- 前の決定を変えるときは、古い方の `status` を `superseded` にし、`superseded_by` に新しい ADR のファイル名から `.md` を除いたものを書く。
- 一部だけ変えるときも、まだ効いている決定を新しい ADR にまるごと書く。変えない点も書き写し、新しい ADR だけを読めば足りるようにする。背景に、前の ADR から何を変えたかを書く。
- 古い ADR を `accepted` のまま、一部だけ置き換えた形にはしない。
- この置き換えはふつうの作業で、人の承認は要らない。人に確かめるのは、「人間の決定」と残っているものと逆の方向に変えるときと、戻せない判断のときだけ。

## 目次

目次は手で書かない。ADR を足したり `status` を変えたりしたら、リポジトリのルートで次を実行する。

```sh
python3 ~/dotfiles/scripts/adr-index.py
```

スクリプトは、下の 2 行の間と `docs/adr/index/` の中を作り直す。

<!-- adr-index:start -->
| ドメイン | 有効な ADR | 目次 |
|---------|-----------|------|
| cross | 2 | [index/cross.md](index/cross.md) |
| game | 1 | [index/game.md](index/game.md) |
| platform | 2 | [index/platform.md](index/platform.md) |
| presentation | 1 | [index/presentation.md](index/presentation.md) |
| records | 1 | [index/records.md](index/records.md) |
| romaji-input | 2 | [index/romaji-input.md](index/romaji-input.md) |
| （置き換え済み・廃止・取り下げ） | 0 | [index/inactive.md](index/inactive.md) |
<!-- adr-index:end -->
