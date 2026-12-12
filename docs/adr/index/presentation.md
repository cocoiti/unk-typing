# ADR の目次: presentation

このファイルは scripts/adr-index.py が作る。手で書き換えない。

| ADR | 決定の要点 | 関連 |
|-----|-----------|------|
| [2026-12-12-guide-character-images](../2026-12-12-guide-character-images.md) | 案内役「ぽてぴ」はうんちの形のオリジナルの友だち 1 体で、案内役と目じるしの絵は画像生成で作った WebP、メダル・キーボード・手は SVG、色は colors.ts にだけ書く | docs/spec/presentation.md, src/data/guide.ts, src/data/lines.ts, src/ui/colors.ts, src/ui/Guide.tsx, src/ui/Mark.tsx, src/ui/MedalBadge.tsx, src/assets/, README.md |
| [2026-12-12-sound-synth-and-probe](../2026-12-12-sound-synth-and-probe.md) | 効果音は src/ui/sound.ts の playSound(kind) からだけ Web Audio の発振器で合成し、鳴らそうとした種類を本番のビルドでも window.__unkTyping.soundLog に残す | docs/spec/presentation.md, docs/spec/README.md, src/ui/sound.ts, src/ui/SoundSwitch.tsx, src/storage/sound.ts |
