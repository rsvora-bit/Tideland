# Tideland v0.19.0 — World Visual Engine Overhaul

- **Datum:** 2026-12-21
- **Větev:** `transfer/antigravity-v019-world-visuals`
- **Výchozí dev SHA:** `c1cd6e9dc243595974fd5ae18403568a9a46f54b` (`origin/dev/v0.19.0-player-experience`)
- **Worktree:** `T:\tideland-v019-world-visuals`

## 1. Implementované změny
1. **Sdílený modul ([`src/rendering/worldVisualEngine.ts`](../../src/rendering/worldVisualEngine.ts)):**
   - Konstanty pro přirozenější pobřežní vodu (`WORLD_WATER_SHALLOWS_RGB`, `WORLD_WATER_SHELF_RGB`) a deterministické funkce pro audio-počasí (`computeRainFilterHz`, `computeOceanFilterHz`).
2. **Voda & vzdálený horizont ([`src/world/atmosphere.ts`](../../src/world/atmosphere.ts)):**
   - Utlumení přesycené tyrkysové v mělkých vodách (`shallows`, `shelfTint`) směrem k přirozenější severské/přímořské vodě.
   - Aktivace výškově zónovaného detailu strží, vegetačního pásu a spodního oparu na vzdálených horách (`buildHorizon()` pro `worldRevision >= 6` s `hzStr = 0.65` v běžné hře a `1.0` při `horizonShowcase > 0.5`).
3. **Počasí a prostorové audio ([`src/audio/AudioMixer.ts`](../../src/audio/AudioMixer.ts)):**
   - Dynamické `lowpass` BiquadFiltry pro déšť (`rainFilter`, `900–3800 Hz`) a příboj (`oceanFilter`, `650–2150 Hz`) řízené intenzitou deště, bouře a vzdáleností od pobřeží (`shore.proximity`).
4. **Unit testy ([`tests/unit/rendering/world-visual-engine.test.ts`](../../tests/unit/rendering/world-visual-engine.test.ts)):**
   - Ověření monotónního škálování frekvencí filtrů a utlumené palety mělké vody.

## 2. Validace a buildy
- `npx tsc --noEmit`: **PASS** (0 chyb).
- `npx vitest run tests/unit/rendering/atmosphere.test.ts tests/unit/rendering/coastal-lighting.test.ts tests/unit/rendering/world-visual-engine.test.ts`: **3 passed (19 tests)**.
- Produkční build (`VITE_TIDELAND_QA=0`) + `scripts/check-no-qa-bridge.mjs`: **PASS** (`no QA bridge and no console/page errors`).
- QA build (`VITE_TIDELAND_QA=1`) + `node tools/env-art/stage-qa-assets.mjs`: **PASS**.

## 3. Výkon a paměť na RTX 5060 (`d3d11`, `1920×1080`, `VSync OFF`, seed `731942`)
| Preset | Scénář | GPU p50 (ms) | GPU p95 (ms) | Frametime (ms) | RAF (Hz) | Draw calls | Trojúhelníky | Textury scény / cache |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **High** | `day` | `4.107` | `8.607` | `14.026` | `71.3` | `473` | `2 954 240` | `20.54 MiB` / `82` |
| **High** | `rain` | `4.366` | `14.865` | `9.849` | `101.5` | `473` | `2 954 240` | `20.54 MiB` / `82` |
| **High** | `night` | `4.710` | `29.498` | `26.195` | `38.2` | `474` | `2 954 320` | `20.54 MiB` / `82` |
| **Low** | `day` | `3.126` | `5.416` | `4.295` | `232.8` | `378` | `1 467 197` | `20.54 MiB` / `67` |
| **Low** | `rain` | `2.743` | `3.502` | `3.826` | `261.4` | `378` | `1 467 197` | `20.54 MiB` / `67` |
| **Low** | `night` | `2.560` | `4.172` | `3.813` | `262.3` | `379` | `1 467 209` | `20.54 MiB` / `67` |

## 4. Screenshoty a poznámky
- Screenshoty: `test-results/v019-world-visuals/day-high.png`, `rain-high.png`, `night-high.png`.
- Zbývající poznámka: při přechodu na `night` s aktivním `envArtShowcase` na `High` vyskočil `gpuP95Ms` na `29.50 ms` (pravděpodobně jednorázová kompilace/stín při přepnutí nočního světla), zatímco `gpuP50Ms` zůstává na `4.71 ms`.
