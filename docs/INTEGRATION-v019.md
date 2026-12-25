# Tideland v0.19.0 — Master Integration (`transfer/tideland-v019-unified`)

- Datum: 2026-12-21
- Integrační worktree: `T:\tideland-v019-unified`
- Výchozí kandidát: `85349a3ea9c814b49b2bb2b3cf8736c0d7bd212b` (`transfer/codex-v019-final-integration`)

## 1. Původní větve a SHA

| Větev | SHA | Stav v kandidátovi |
| --- | --- | --- |
| `transfer/codex-v019-final-integration` | `85349a3ea9c814b49b2bb2b3cf8736c0d7bd212b` | Výchozí základ (obsahuje unified coast/forest/rock, KTX2, `skyWeatherOverhaul`, `environmentAssetProfile`, `island-map` redesign) |
| `transfer/claude-v019-industrial-art` | `15aef1e2ec29e0b9530f4bb7ebd0c761b4901204` | Převzaty chybějící industriální modely (`models-ind/*`), textury (`textures-ind/*`), `industrialArtShowcase.ts`, V3 overhaul (`models-v3/*`, `textures-v3/*`, `environmentArtOverhaul.ts`, `vegetationSuppression.ts`) a nástroje/worklog |
| `transfer/claude-v019-visual-overhaul` | `06d81307853d5027fc71457dcbbfd66c328db566` | Předchůdce `15aef1e`, plně obsaženo |
| `transfer/antigravity-v019-env-pipeline` | `97b31ae6bf3abbcb52317d27c13c011547ee2c71` | Plně obsaženo v `85349a3` (`b8e2a1f`, `c296535`, `458e233`, `2891fdd`) |
| `transfer/antigravity-v019-engine` | `ab3adfde1d22bc392bcfde8ee1220f7d7e0304eb` | Již dříve převzato přes `dev` / `85349a3` |
| `transfer/claude-cp03-weapons` | `06d94c62d99baccbe46975e391d7d0a5e67b9f8a` | Již integrováno v `dev` (`dd5ea6d`, `ffe3d70`) |

## 2. Co bylo integrováno a opraveno
- Oprava `tests/unit/rendering/environment-asset-profile.test.ts` (oddělení `import { readFileSync } from 'node:fs'` od komentáře).
- Převzetí industriálních assetů (`assets-qa/env-art/models-ind/*`, `textures-ind/*`), V3 assetů (`models-v3/*`, `textures-v3/*`), `src/rendering/envArt/industrialArtShowcase.ts`, `environmentArtOverhaul.ts`, `vegetationSuppression.ts`, `tools/env-art/*` a `docs/worklog/2026-12-21/V0.19.0-INDUSTRIAL-ART.md` z `15aef1e`.

## 3. Co zůstává pouze QA/DEV
- `assets-qa/env-art/**` (staging pouze do `dist/qa/env-art` přes `tools/env-art/stage-qa-assets.mjs`).
- `src/rendering/envArt/*`, `src/rendering/skyWeatherOverhaul.ts`, `window.__TIDELAND.*` QA bridge.
- Produkční build (`VITE_TIDELAND_QA=0`) neobsahuje QA bridge ani `assets-qa`.

## 4. Testy, buildy a výkon
- `npx tsc --noEmit`: **PASS** (0 chyb).
- `npx vitest run`: **978 passed | 1 skipped** (3 soubory s 5s timeoutem při paralelním běhu prošly izolovaně **12/12**; `scripts/verify-version-archive.test.mjs` není Vitest suite).
- `VITE_TIDELAND_QA=0` (`dist-prod`) + `check-no-qa-bridge.mjs`: **PASS**.
- `VITE_TIDELAND_QA=1` (`dist`) + `stage-qa-assets.mjs`: **PASS**.
- RTX 5060 (`1920×1080`, `VSync OFF`, `envArtShowcaseForTest('enable')`): `20.54 MiB` aktivní textury scény (`50` textur, `1.00 MiB` KTX2 payload), `67–82` textur v cache, GPU `p50 = 2.4–3.9 ms` (`High`), `1.6–2.6 ms` (`Low`).
- Screenshoty: `test-results/v019-envart-v2/`, `test-results/v019-world-overhaul/`, `test-results/v019-sky-weather/`.

## 5. Co chybí a instrukce pro pokračování na Macu
- `industrialArtShowcase.ts` a V3 moduly jsou připravené v QA/DEV; finální zapojení do `GameApp.ts` / `dev` vyžaduje kontrolu na Macu (Apple M5) a následné `Full Release QA` před vydáním.
- Na Macu: `git fetch origin && git checkout -b review/v019-unified origin/transfer/tideland-v019-unified` (nebo `git cherry-pick` po schválení Romanem), `npm ci && npx tsc --noEmit && npx vitest run tests/unit`.
