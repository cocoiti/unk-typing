# ADR の目次: cross

このファイルは scripts/adr-index.py が作る。手で書き換えない。

| ADR | 決定の要点 | 関連 |
|-----|-----------|------|
| [2026-12-12-local-storage-format](../2026-12-12-local-storage-format.md) | 保存は localStorage の 2 つのキー（遊ぶ人・記録）に版つきの JSON で書き、id は再利用せず、書けなければメモリに切りかえ、読めない値は捨てる | docs/spec/players.md, docs/spec/records.md, src/storage/kv.ts, src/storage/players.ts, src/storage/records.ts |
| [2026-12-12-tech-stack](../2026-12-12-tech-stack.md) | Vite + TypeScript + Preact で静的サイトを作り、Vitest と Playwright で確かめ、保存は localStorage にする | docs/spec/README.md, docs/spec/platform.md, docs/spec/records.md |
