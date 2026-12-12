# ADR の目次: romaji-input

このファイルは scripts/adr-index.py が作る。手で書き換えない。

| ADR | 決定の要点 | 関連 |
|-----|-----------|------|
| [2026-12-12-judge-by-character](../2026-12-12-judge-by-character.md) | ローマ字はキーの位置ではなく出る文字で判定し、ガイドは訓令式から始めて打ち方に合わせて切りかえる | docs/spec/romaji-input.md, docs/spec/lessons.md |
| [2026-12-12-romaji-judge-pure-functions](../2026-12-12-romaji-judge-pure-functions.md) | ローマ字の判定は、位置ごとに打ち方の候補を並べて前の字から決める純粋な関数にし、キーの読み取りは classifyKey 1 つを LESSON と共用する | docs/spec/romaji-input.md, docs/spec/lessons.md, src/domain/romaji.ts, src/domain/key.ts, src/data/romaji-table.ts |
