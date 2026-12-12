---
status: accepted
domain: cross
summary: 保存は localStorage の 2 つのキー（遊ぶ人・記録）に版つきの JSON で書き、id は再利用せず、書けなければメモリに切りかえ、読めない値は捨てる
related: [docs/spec/players.md, docs/spec/records.md, src/storage/kv.ts, src/storage/players.ts, src/storage/records.ts]
---

# 保存は localStorage の 2 つのキーに版つきの JSON で書き、書けなければメモリに切りかえる

## 背景

遊ぶ人と記録の保存を初めて実装する（Issue #4）。保存先は localStorage で、キーに版の番号を入れ、読めない値は記録なしにすることは ADR tech-stack で決まっている。今回は、キーの分け方、遊ぶ人と記録のつなぎ方、保存が使えないときと読めないときの扱いを決める。保存の形はあとから変えにくい（変えるには読みかえの処理が要る）。

## 決定

- キーは `unk-typing:v1:players` と `unk-typing:v1:records` の 2 つ。形を変えるときは版を上げた新しいキーにする。
- players は `{ players: [{ id, nickname, mark }], lastSelectedId, nextId }`。並びが登録した順。id は 1 から振る整数で、消した人の id は再利用しない（nextId を残す）。記録は id でつなぐので、同じニックネームでつくり直しても前の記録は出ない。
- records は `{ "<遊ぶ人の id>": { "<ステージの id>": { recent, best, medal } } }`。ステージの id は `lesson-1`〜`lesson-9`・`game-1`〜`game-7`。recent は古い順の 10 回分。
- players は 1 か所でも形や決まり（6 人まで・ニックネームの決まり・知らない目じるし）に合わなければ、まるごと読めないとして、遊ぶ人なしにする。records は、ステージ 1 つの形がちがえばそのステージだけ、全体が読めなければ全体を記録なしにする。
- サイトを開いたとき、持ち主（players にいる id）のいない記録を消す。遊ぶ人を消したときは、その人の記録も消す。
- localStorage にさわれない、または書き込みが例外を投げたら、そのあとの書き込みはぜんぶページの中のメモリにし、`isPersistent()` を false にする。書いていないキーは localStorage から読みつづける。
- localStorage にさわるのは `src/storage/` だけ。決まり（ニックネーム・記録の入れかえ）は `src/domain/` の純粋な関数で、保存の層は読み・決まりをあてはめ・書く。

## 却下した案

- 遊ぶ人ごとに記録のキーを分ける（`records:<id>`）: こわれたときの範囲は小さいが、持ち主のいない記録を探すのにすべてのキーを並べる必要があり、ほかのサイトのキーとまざる。記録は 6 人 × 16 ステージ × 10 回で小さい。
- ニックネームで記録をつなぐ: 名前を変えると記録が外れ、消した人と同じ名前でつくると前の記録が出る（PLAYER-21・PLAYER-27 に反する）。
- 遊ぶ人の情報のこわれた部分だけを捨てて残りを使う: こわれ方によっては、別の人の記録が別の人につく。人数が少なく、つくり直しは手軽。
- 書き込みに失敗するたびに localStorage を試し直す: 遊ぶ人は残って記録は残らない、のような半分だけ残る状態ができる。

## 影響

- PLAYER-21・PLAYER-26・PLAYER-27・PLAYER-30、RECORD-20・RECORD-21・RECORD-24。
- 記録の画面・結果の画面の Issue は `src/storage/records.ts` の `saveStageResult`・`loadPlayerRecords` と、`KeyValueStore.isPersistent()` を使う。
- 音のスイッチの保存は、別のキー（版つき）を同じ `KeyValueStore` で読み書きする。
