# Tideland v0.19.0 — World Visual Engine Overhaul

- **Datum:** 2026-12-21
- **Větev:** `transfer/antigravity-v019-world-visuals`
- **Výchozí dev SHA:** `c1cd6e9dc243595974fd5ae18403568a9a46f54b` (`origin/dev/v0.19.0-player-experience`)
- **Worktree:** `T:\tideland-v019-world-visuals`

## 1. Implementované změny podle oblastí
1. **Voda, pěna, vlny a dešťové kruhy ([`src/world/atmosphere.ts`](../../../src/world/atmosphere.ts), [`src/rendering/worldVisualEngine.ts`](../../../src/rendering/worldVisualEngine.ts)):**
   - Utlumení přesycené tyrkysové v mělkých vodách (`shallows`, `shelfTint`).
   - Zapojení Schlick Fresnel odrazů oblohy, hloubkové absorpce (`exp(-waterDepth * vec3(.42,.14,.11))`), organicky rotované pěny (`mat2(.8,-.6,.6,.8)`), pobřežního `swash` příboje a výraznějších dešťových kruhů (`rainRing`) přímo v běžném světě (`revision6 > .5`).
2. **Obloha, vývoj mraků & horizont ([`src/world/atmosphere.ts`](../../../src/world/atmosphere.ts)):**
   - Druhá nezávislá rychlost pohybu mraků (`drift2`) pro přirozený vývoj oblačnosti v čase.
   - Aktivace výškově zónovaného detailu strží, vegetačního pásu a spodního oparu na vzdálených horách (`buildHorizon()` pro `worldRevision >= 6` s `hzStr = 0.65` v běžné hře a `1.0` při `horizonShowcase > 0.5`).
3. **LOD & mizení textur při pohybu ([`src/rendering/environment.ts`](../../../src/rendering/environment.ts), [`src/rendering/textureFiltering.ts`](../../../src/rendering/textureFiltering.ts)):**
   - Oprava mizení `LOD1`/`LOD2` stromů v běžném světě: na `treeBatches` (`trunks`, `crowns`, `masses` i všech `lodMeshes`) nastaveno `frustumCulled = false`, protože vlastní cell-based frustum culling probíhá v `updateGeneratedTreeBatch(...)` a předchozí `computeBoundingSphere()` při `count = 0` generovalo nulovou kouli kolem `(0,0,0)`.
   - Přidáno `shadowSide = THREE.FrontSide` na `generatedTreeBarkMaterial`.
   - Rozšíření `applyAnisotropicFiltering(...)` i na `THREE.ShaderMaterial.uniforms` (terén, skály, voda).
4. **Počasí a prostorové audio ([`src/audio/AudioMixer.ts`](../../../src/audio/AudioMixer.ts), [`src/audio/synth.ts`](../../../src/audio/synth.ts)):**
   - Dynamické `lowpass` BiquadFiltry pro déšť (`rainFilter`, `900–3800 Hz`) a příboj (`oceanFilter`, `650–2150 Hz`) podle deště, bouře a vzdálenosti od pobřeží (`shore.proximity`).
   - Vylepšená syntéza v `synth.ts`: dvouvrstvá modulace poryvů větru (`wind`), hlubší spodní pásmo vlny + sykot pěny (`surf`), teplejší spodní šum kapek + hustší crakle (`rain`).

## 2. Validace a buildy
- `npx tsc --noEmit`: **PASS** (0 chyb).
- `npx vitest run tests/unit/rendering/atmosphere.test.ts tests/unit/rendering/coastal-lighting.test.ts tests/unit/rendering/world-visual-engine.test.ts tests/unit/rendering/environment-visuals.test.ts tests/unit/world/rb1-vegetation-correctness.test.ts`: **5 passed (46 tests)**.
- Produkční build (`VITE_TIDELAND_QA=0`) + `scripts/check-no-qa-bridge.mjs`: **PASS** (`no QA bridge and no console/page errors`).
- QA build (`VITE_TIDELAND_QA=1`) + `node tools/env-art/stage-qa-assets.mjs`: **PASS**.

## 3. Výkon a paměť na RTX 5060 (`d3d11`, `1920×1080`, `VSync OFF`, seed `731942`)
| Preset | Scénář | GPU p50 (ms) | GPU p95 (ms) | Frametime (ms) | RAF (Hz) | Draw calls | Trojúhelníky | Textury scény / cache |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **High** | `day` | `4.384` | `15.110` | `11.931` | `83.8` | `490` | `3 014 713` | `20.54 MiB` / `82` |
| **High** | `sunset` | `4.409` | `15.872` | `8.746` | `114.3` | `490` | `3 014 713` | `20.54 MiB` / `82` |
| **High** | `rain` | `4.134` | `16.184` | `8.549` | `117.0` | `490` | `3 014 713` | `20.54 MiB` / `82` |
| **High** | `night` | `4.891` | `23.782` | `17.436` | `57.4` | `491` | `3 014 793` | `20.54 MiB` / `82` |
| **Low** | `day` | `2.830` | `3.884` | `3.892` | `256.9` | `393` | `1 480 804` | `20.54 MiB` / `67` |
| **Low** | `sunset` | `2.761` | `5.209` | `3.692` | `270.8` | `393` | `1 480 804` | `20.54 MiB` / `67` |
| **Low** | `rain` | `2.732` | `3.938` | `3.797` | `263.3` | `393` | `1 480 804` | `20.54 MiB` / `67` |
| **Low** | `night` | `2.643` | `3.578` | `3.864` | `258.8` | `394` | `1 480 816` | `20.54 MiB` / `67` |

*(Pozn.: Nárůst `drawCalls` z `473` na `490` a trojúhelníků z `2.95M` na `3.01M` na `High` potvrzuje, že `LOD1`/`LOD2` stromy už nejsou falešně odcullované.)*

## 4. Screenshoty a pokyny pro Codexe
- Screenshoty: `test-results/v019-world-visuals/day-high.png`, `sunset-high.png`, `rain-high.png`, `night-high.png`.
- **Integrace Codexem:** změny jsou v `src/rendering/worldVisualEngine.ts`, `src/rendering/textureFiltering.ts`, `src/rendering/environment.ts`, `src/world/atmosphere.ts`, `src/audio/AudioMixer.ts`, `src/audio/synth.ts` a `tests/unit/rendering/world-visual-engine.test.ts`.
