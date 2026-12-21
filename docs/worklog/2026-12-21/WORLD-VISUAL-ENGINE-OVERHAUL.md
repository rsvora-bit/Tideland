# Tideland v0.19.0 — World Visual Engine Overhaul

- **Datum:** 2026-12-21
- **Větev:** `transfer/antigravity-v019-world-visuals`
- **Výchozí dev SHA:** `c1cd6e9dc243595974fd5ae18403568a9a46f54b` (`origin/dev/v0.19.0-player-experience`)
- **Worktree:** `T:\tideland-v019-world-visuals`

## 1. Implementované změny
1. **Sdílený modul ([`src/rendering/worldVisualEngine.ts`](../../src/rendering/worldVisualEngine.ts)):**
   - Konstanty pro přirozenější pobřežní vodu (`WORLD_WATER_SHALLOWS_RGB`, `WORLD_WATER_SHELF_RGB`) a deterministické funkce pro audio-počasí (`computeRainFilterHz`, `computeOceanFilterHz`).
2. **Voda, obloha & vzdálený horizont ([`src/world/atmosphere.ts`](../../src/world/atmosphere.ts)):**
   - Utlumení přesycené tyrkysové v mělkých vodách (`shallows`, `shelfTint`) směrem k přirozenější přímořské vodě.
   - Druhá nezávislá rychlost pohybu mraků (`drift2`) v sky shaderu pro přirozený vývoj a tvarování oblačnosti v čase.
   - Aktivace výškově zónovaného detailu strží, vegetačního pásu a spodního oparu na vzdálených horách (`buildHorizon()` pro `worldRevision >= 6` s `hzStr = 0.65` v běžné hře a `1.0` při `horizonShowcase > 0.5`).
3. **Textury a anisotropní filtrování ([`src/rendering/textureFiltering.ts`](../../src/rendering/textureFiltering.ts)):**
   - Rozšíření `applyAnisotropicFiltering(...)` na `THREE.ShaderMaterial.uniforms` (terén, skály, voda), aby textury v custom shaderech nezůstávaly na `anisotropy = 1` při šikmém pohledu a pohybu.
4. **Počasí a prostorové audio ([`src/audio/AudioMixer.ts`](../../src/audio/AudioMixer.ts), [`src/audio/synth.ts`](../../src/audio/synth.ts)):**
   - Dynamické `lowpass` BiquadFiltry pro déšť (`rainFilter`, `900–3800 Hz`) a příboj (`oceanFilter`, `650–2150 Hz`) řízené intenzitou deště, bouře a vzdáleností od pobřeží (`shore.proximity`).
   - Vylepšení syntézy smyček v `synth.ts`: dvouvrstvá modulace poryvů větru (`wind`), hlubší spodní pásmo vlny + sykot pěny (`surf`), a teplejší spodní šum kapek + hustší crakle (`rain`).
5. **Unit testy ([`tests/unit/rendering/world-visual-engine.test.ts`](../../tests/unit/rendering/world-visual-engine.test.ts)):**
   - Ověření monotónního škálování frekvencí filtrů a utlumené palety mělké vody.

## 2. Validace a buildy
- `npx tsc --noEmit`: **PASS** (0 chyb).
- `npx vitest run tests/unit/rendering/atmosphere.test.ts tests/unit/rendering/coastal-lighting.test.ts tests/unit/rendering/world-visual-engine.test.ts tests/unit/rendering/environment-visuals.test.ts`: **4 passed (43 tests)**.
- Produkční build (`VITE_TIDELAND_QA=0`) + `scripts/check-no-qa-bridge.mjs`: **PASS** (`no QA bridge and no console/page errors`).
- QA build (`VITE_TIDELAND_QA=1`) + `node tools/env-art/stage-qa-assets.mjs`: **PASS**.

## 3. Výkon a paměť na RTX 5060 (`d3d11`, `1920×1080`, `VSync OFF`, seed `731942`)
| Preset | Scénář | GPU p50 (ms) | GPU p95 (ms) | Frametime (ms) | RAF (Hz) | Draw calls | Trojúhelníky | Textury scény / cache |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **High** | `day` | `4.824` | `27.152` | `20.103` | `49.7` | `473` | `2 954 240` | `20.54 MiB` / `82` |
| **High** | `sunset` | `3.924` | `16.037` | `8.597` | `116.3` | `473` | `2 954 240` | `20.54 MiB` / `82` |
| **High** | `rain` | `4.396` | `15.170` | `8.508` | `117.5` | `473` | `2 954 240` | `20.54 MiB` / `82` |
| **High** | `night` | `4.492` | `10.084` | `9.397` | `106.4` | `474` | `2 954 320` | `20.54 MiB` / `82` |
| **Low** | `day` | `2.798` | `5.298` | `4.046` | `247.1` | `378` | `1 467 197` | `20.54 MiB` / `67` |
| **Low** | `sunset` | `2.727` | `5.042` | `3.851` | `259.7` | `378` | `1 467 197` | `20.54 MiB` / `67` |
| **Low** | `rain` | `2.720` | `7.098` | `4.210` | `237.5` | `378` | `1 467 197` | `20.54 MiB` / `67` |
| **Low** | `night` | `2.221` | `6.361` | `4.177` | `239.4` | `379` | `1 467 209` | `20.54 MiB` / `67` |

## 4. Screenshoty a pokyny pro Codexe
- Screenshoty: `test-results/v019-world-visuals/day-high.png`, `sunset-high.png`, `rain-high.png`, `night-high.png`.
- **Integrace Codexem:** změny jsou izolované v `src/rendering/worldVisualEngine.ts`, `src/rendering/textureFiltering.ts`, `src/world/atmosphere.ts`, `src/audio/AudioMixer.ts`, `src/audio/synth.ts` a `tests/unit/rendering/world-visual-engine.test.ts` — lze je čistě sloučit do `dev/v0.19.0-player-experience` bez zásahu do savů, gameplay nebo Claudeových Blender zdrojů.
- **Známý nedostatek:** na `High` při prvním snímku `day` po přepnutí showcase dosáhl `gpuP95Ms` hodnoty `27.15 ms` (jednorázový compile/upload po přepnutí), ustálený `gpuP50Ms` je `3.92–4.82 ms`.
