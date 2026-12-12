---
status: accepted
domain: romaji-input
summary: ローマ字の判定は、位置ごとに打ち方の候補を並べて前の字から決める純粋な関数にし、キーの読み取りは classifyKey 1 つを LESSON と共用する
related: [docs/spec/romaji-input.md, docs/spec/lessons.md, src/domain/romaji.ts, src/domain/key.ts, src/data/romaji-table.ts]
---

# ローマ字の判定は位置ごとの候補を使う純粋な関数にし、キーの読み取りは classifyKey 1 つにする

## 背景

ROMAJI の判定を初めて実装する（Issue #3）。判定は ADR judge-by-character に従い、出る文字で行う。GAME は判定の結果で画面と得点を動かし、LESSON は判定を使わずキーの読み取りだけを使う。「し」の `si`/`shi` のまぜ方、「ん」の `n` 1 つ、「っ」の子音の重ね方は、次のひらがなで正しい打ち方が変わる。

## 決定

- 判定は `src/domain/romaji.ts` の純粋な関数にする。`startJudge(prompt)` が状態を作り、`press(state, ch)` は新しい状態と `correct`/`miss` を返す。`isDone`・`missCount`・`guide` は状態から読むだけ。状態はふつうのオブジェクトで、画面の状態にそのまま入れられる。
- 打ち方は、お題の今の位置から打てる候補（ローマ字と、進むひらがなの数）を並べて求める。打った字が候補の続きなら正しいキー。候補を打ち終え、それより長い候補がないときに進む。「ん」の `n` のように長い候補（`nn`）が残るときは、次のキーで決める。
- 打ち方の表は `src/data/romaji-table.ts` にデータとして持ち、表の先頭をガイドに出す。
- キーの読み取りは `src/domain/key.ts` の `classifyKey` 1 つにし、LESSON も使う。KeyboardEvent ではなく `{ key, code, ctrlKey, altKey, metaKey, repeat }` を受け取る。Enter と Esc も戻り値に入れ、画面ごとに別の読み取りを作らない。
- 判定できないお題（`isTypable` が false）と、打ち終えたお題への `press` は呼ぶ側の誤りとして例外を投げる。

## 却下した案

- 正規表現でお題全体のローマ字を一度に作る: 打っている途中の位置と、まとまりごとの打ち方のまぜ方を追えず、ガイドの切りかえも作れない。
- お題の打ち方をすべて並べてから前方一致で探す: 「っ」「ん」と別の打ち方の組み合わせでお題の長さに対して数が増える。位置ごとの候補なら一定の手間で済む。
- `judge.press()` のような状態を持つオブジェクト: 画面の状態に入れにくく、テストで途中の状態を作りにくい。
- KeyboardEvent を直接受ける: 画面を通さない単体テストで、日本語入力がオンのとき（`key: 'Process'`）の入力を作りにくい。

## 影響

- ROMAJI-1〜35・ROMAJI-3-1 は Vitest で確かめる（`src/domain/romaji.test.ts`・`src/domain/key.test.ts`）。
- GAME はお題ごとに `startJudge` を呼び、`classifyKey` が `char` を返したキーだけを `press` に渡す。LESSON は `classifyKey` だけを使い、ミスを自分で数える。
