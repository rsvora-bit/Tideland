# Tideland v0.20 — Next-Generation Visual Overhaul (`Tideland Ultra Atmosphere`)

- **Autorství:** Visual research by Antigravity
- **Základ (v0.20 dev):** `22360ee1653881257a0ddef18ab5024d7875ac4e` (`origin/dev/v0.20.0-world-survival-overhaul`)
- **Výzkumná větev:** `research/antigravity-v020-shader-overhaul`
- **Hardware QA:** Windows 11, Intel i5-11400F, NVIDIA RTX 5060, `1920×1080`, `High` & `Ultra`, VSync OFF, seed `731942`

---

## 1. Přehled nového profilu `Tideland Ultra Atmosphere` (`shaderStyle = 'ultra'`)

Profil je plně volitelný v Nastavení grafiky (**Vzhled světa -> Ultra atmosféra / Ultra Atmosphere**) i přes QA API (`window.__TIDELAND.shaderStyleForTest('ultra')`). Stávající profily `original`, `cinematic` a `vibrant` zůstávají zachované beze změny.

### Implementované změny podle souborů
- **[src/core/types.ts](file:///T:/Tideland-v020-ShaderOverhaul/src/core/types.ts):** Rozšířen typ `ShaderStyle` o `'ultra'`.
- **[src/rendering/shaderStyle.ts](file:///T:/Tideland-v020-ShaderOverhaul/src/rendering/shaderStyle.ts):**
  - `leafGlow = 1.35` pro výraznější prosvítání korun stromů.
  - Rozšířené `styleSkyTone`, `styleAir` (bohatší ranní údolní mlha, vyšší forward scatter `.88`), `styleShafts` (`1.45×` síla světelných paprsků) a `styleLight` (teplejší nízké slunce + chladný oblohový fill).
- **[src/world/atmosphere.ts](file:///T:/Tideland-v020-ShaderOverhaul/src/world/atmosphere.ts):**
  - **Obloha:** 3vrstvý paralaxní profil mraků (`slice`, `slice2`) se silnějším *silver-lining* okrajem a teplejším rozptylem na horizontu.
  - **Voda:** Zesílené normály vln (`1.58×`), silnější sluneční odlesková cesta (`1.38×`) a pobřežní mořský opar (`1.25×`).
- **[src/rendering/WorldPostFX.ts](file:///T:/Tideland-v020-ShaderOverhaul/src/rendering/WorldPostFX.ts):**
  - Nová grading křivka pro `shaderStyle > 2.5` (filmový kontrast se zachováním detailů ve stínech, chladné stíny, teplé světla, jemná viněta a `0.88` váha paprsků).
- **[src/world/materials.ts](file:///T:/Tideland-v020-ShaderOverhaul/src/world/materials.ts):**
  - Napojení `styleUniforms.shaderStyle` na `terrainMaterial`: zesílený blízký mikro-reliéf (`1.72×`) a dynamické dešťové kaluže (`roughnessFactor -> 0.05` při `surfaceWetness > 0.04` na plochém terénu).
- **[src/rendering/FreshWaterSurface.ts](file:///T:/Tideland-v020-ShaderOverhaul/src/rendering/FreshWaterSurface.ts):**
  - Řeky a jezera napojeny na `styleUniforms.shaderStyle` (`fwStyle`) a `rainRings(vAt)` při dešti, jasnější mělčina (`shallow`), výraznější proudové vlny (`1.45×`) a pěna peřejí (`1.35×`).
- **[src/rendering/skyReflection.ts](file:///T:/Tideland-v020-ShaderOverhaul/src/rendering/skyReflection.ts):**
  - `skStyle` pro přirozenější odlesky oblohy a slunce na kovu, skle a mokrém kameni/dřevě.
- **[src/rendering/WorldPostFX.ts](file:///T:/Tideland-v020-ShaderOverhaul/src/rendering/WorldPostFX.ts) (`DepthAO`):** Zesílení kontaktního AO pod stromy a podrostem (`1.18×` síla, `1.15×` maxDarkening) pro `ultra`.
- **[src/ui/UI.ts](file:///T:/Tideland-v020-ShaderOverhaul/src/ui/UI.ts), [src/ui/i18n.ts](file:///T:/Tideland-v020-ShaderOverhaul/src/ui/i18n.ts), [src/rendering/materialSamples.ts](file:///T:/Tideland-v020-ShaderOverhaul/src/rendering/materialSamples.ts):** Přidána karta `Ultra Atmosphere` / `Ultra atmosféra`; ověřeno přetrvání v `localStorage` po reloadu (`persistedStyle: "ultra"`).

---

## 2. Výkon na RTX 5060 (`1920×1080`, VSync OFF, Seed `731942`)

Zdroj: [metrics.json](file:///T:/Tideland-v020-ShaderOverhaul/test-results/v020-shaders/metrics.json) (2 opakování pro každou kombinaci; menu startup `14 708 ms`, vstup do hry `167 ms`, `0` chyb konzole):

| Preset | Shader Style | Run | Avg FPS | 1% Low FPS | Frame p50 / p95 / p99 | GPU p50 / p95 | Draw calls | Trojúhelníky |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| High | original | #1 / #2 | 97.1 / 106.1 | 54.9 / 54.9 | 12.1 / 18.0 / 18.2 ms | 4.092 / 5.685 ms | 395 | 1,335,944 |
| High | cinematic | #1 / #2 | 108.4 / 107.6 | 81.3 / 82.0 | 12.0 / 12.2 / 12.3 ms | 4.269 / 5.722 ms | 395 | 1,341,386 |
| High | vibrant | #1 / #2 | 103.8 / 107.6 | 82.0 / 81.3 | 12.1 / 12.2 / 12.3 ms | 4.238 / 6.341 ms | 395 | 1,341,412 |
| High | **ultra** | #1 / #2 | **106.8 / 109.2** | **81.3 / 54.6** | **12.0 / 12.2 / 12.3 ms** | **4.282 / 5.579 ms** | 397 | 1,341,708 |
| Ultra | original | #1 / #2 | 108.4 / 108.4 | 54.9 / 81.3 | 12.0 / 12.2 / 12.3 ms | 4.004 / 5.215 ms | 394 | 1,332,785 |
| Ultra | **ultra** | #1 / #2 | **105.3 / 110.8** | **54.9 / 82.0** | **12.0 / 12.3 / 18.2 ms** (run #1) / **6.3 / 12.2 / 12.2 ms** (run #2) | **4.057 / 5.719 ms** / **4.022 / 5.282 ms** | 395 | 1,332,934 |

- **Cena efektů:** Rozdíl GPU p50 mezi `original` a `ultra` je jen **+0.19 až +0.34 ms** (~4.0 ms → ~4.28 ms), nulový nárůst texturové paměti (`233` textur, `650` geometrií) a téměř totožný počet draw calls (`394–397`).

---

## 3. Instrukce pro integraci do `dev/v0.20.0-world-survival-overhaul`
1. Po vizuálním schválení v [GALLERY.html](file:///T:/Tideland-v020-ShaderOverhaul/test-results/v020-shaders/GALLERY.html) přenést změny z větve `research/antigravity-v020-shader-overhaul` (`cherry-pick` nebo `merge --no-ff`).
2. Všechny úpravy jsou vázané na `shaderStyle === 'ultra'` (`shaderStyle > 2.5`), takže stávající profily a testy (`original`, `cinematic`, `vibrant`) zůstávají nedotčené.
3. **Známá omezení vizuálního QA:**
   - **Low / Medium preset:** `WorldPostFX` (`LightShaftPass`, `DepthAO` a `OutputPass` grading) je na `Low` a `Medium` vypnutý; aktivní zůstávají vylepšení oblohy, oceánu, sladké vody, prosvítání listů a mikro-reliéfu terénu.
   - **Automatické rámování řek a jezer:** `window.__TIDELAND.world()` neexponuje souřadnice `freshWater` (`streams` / `lakes`), takže automatické snímky `05-river-bank` a `06-lake-view` padaly zpět k pobřežnímu spawnu. Funkčnost `FreshWaterSurface.ts` je nutné ověřit při manuálním průchodu světem nebo po vystavení souřadnic v QA bridge.
   - **Přetrvání nastavení:** Ověřeno automaticky přes `localStorage` (`persistedStyle: "ultra"` po `page.reload()`).
