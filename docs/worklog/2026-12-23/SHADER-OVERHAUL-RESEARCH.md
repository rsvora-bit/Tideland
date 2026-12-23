# Tideland v0.19.0 — Shader & Atmosphere Overhaul Research

- **Výchozí základ:** `3481b0f8f6fcfe4eb53bad8657c7072266dbecf7` (`origin/transfer/claude-v019-final-integration`) + předchozí výzkum `78c8d431`
- **Výzkumná větev:** `research/antigravity-v019-visual-prototypes`
- **Worktree:** `T:\Tideland-Visual-Prototypes`
- **Hardware QA:** Windows 11, Intel Core i5-11400F, NVIDIA RTX 5060, `1920×1080`, `High`, VSync OFF, seed `731942`

---

## 1. Přehled tří kombinovaných vizuálních profilů

Všechny tři profily jsou izolované v QA/DEV režimu (`window.__TIDELAND.visualResearchForTest`) a nezasahují do produkční cesty (`VITE_TIDELAND_QA=0` neobsahuje QA bridge).

1. **`cinematic-coast` (`shaderPack = 1`) — Realistické filmové pobřeží**
   - Teplejší směrové světlo, jemné radiální světelné paprsky (*god rays*, 10 vzorků ve screen-space v `WorldPostFX.ts`), výraznější *silver-lining* okraje mraků a silnější sluneční odlesk na vodě (`atmosphere.ts`).
2. **`vibrant-survival` (`shaderPack = 2`) — Výrazný slunečný survival svět**
   - Živější barevná saturace bez přepálení oblohy, čitelnější zeleň lesa a jasnější kontrast pobřeží.
3. **`atmospheric-storm` (`shaderPack = 3`) — Atmosférický les a bouřkové počasí**
   - Chladnější, hlubší bouřkové ladění, hustší oblačnost, dramatičtější kontrast světla a stínů při zatažené obloze a dešti.

---

## 2. Pokrytí 10 oblastí zadání

| Oblast | Implementace a stav v prototypu | Dopad / Poznámka |
| :--- | :--- | :--- |
| **1. Slunce a osvětlení** | `WorldPostFX.ts`: `godRays(vUv)` (10-sample radial pass s `glareUv`, `glareSeen`, `glareColor`) + profilové tónování pro ráno/poledne/západ/noc. | Viditelné paprsky při pohledu ke slunci a čitelnější stíny. |
| **2. Obloha a mraky** | `atmosphere.ts`: `setShaderPack(0\|1\|2\|3)` v `sky` shaderu — vrstvené mraky, výraznější prosvícení okrajů (*silver-lining*), plynulý pohyb dle větru. | Okamžitý vizuální rozdíl bez nárůstu texturové paměti. |
| **3. Voda** | `atmosphere.ts`: `ocean` shader s `1.45×` normálami vln a zesílenou cestou slunečního specularu při `shaderPack > 0`. | Přirozenější odlesky slunce a živější hladina. |
| **4. Les a vítr** | Zachován a sladěn větrný pohyb korun/trávy a ranní opar (`anim-seq-t0..t3.png`). | Plynulý pohyb bez shimmeringu na RTX 5060. |
| **5. Počasí** | Přepínání jasna, západu, bouřky a noci přes `visualResearchPrototypes.ts` a `GameApp.ts`. | Bouřka má zřetelně odlišnou náladu a nasvícení. |
| **6. Terén a materiály** | Zachována stávající geometrie, KTX2 pipeline i kompatibilita savů. | `16.79 MiB` aktivní texturové paměti (beze změny). |
| **7. Celkový vzhled** | 3 kombinované profily (`cinematic-coast`, `vibrant-survival`, `atmospheric-storm`). | Přepínatelné živě v QA preview i v HTML galerii. |
| **8. Předvedení** | `test-results/shader-overhaul/GALLERY.html` s přepínačem PŘED/PO + 25+ screenshotů v `shots/`. | Snímky pokrývají pobřeží, hory, bouřku, noc, západ, les a animaci. |
| **9. Výkon (RTX 5060)** | Měřeno na `1920×1080 High`, VSync OFF (`metrics.json`). | GPU p50 nárůst jen `+0.13` až `+0.30 ms` na pobřeží. |
| **10. Technologie (WebGL2 / WebGPU)** | `src/rendering/webgpuExperiment.ts`: `probeWebGpuSupport()` + návrh compute kernelu `WEBGPU_VOLUMETRIC_CLOUDS_WGSL`. | Viz sekce 4 níže. |

---

## 3. Naměřený výkon na RTX 5060 (`1920×1080`, `High`, VSync OFF, Seed `731942`)

Zdroj: `test-results/shader-overhaul/metrics.json`

| Scéna & Profil | GPU p50 (ms) | GPU p95 (ms) | Frame time (ms) | Odhad Hz | Draw calls | Trojúhelníky | Paměť textur |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Pláž / Poledne — Baseline | 2.807 | 2.838 | 6.69 | 149.4 | 459 | 2,175,186 | 16.79 MiB |
| Pláž / Poledne — Cinematic Coast | 2.941 | 3.217 | 5.93 | 168.5 | 462 | 2,193,958 | 16.79 MiB |
| Pláž / Poledne — Vibrant Survival | 3.100 | 3.157 | 6.14 | 162.8 | 462 | 2,194,606 | 16.79 MiB |
| Pláž / Poledne — Atmospheric Storm | 3.112 | 3.304 | 6.53 | 153.1 | 462 | 2,194,430 | 16.79 MiB |
| Západ slunce — Baseline | 0.892 | 0.955 | 6.04 | 165.5 | 267 | 1,671,012 | — |
| Západ slunce — Cinematic Coast | 0.965 | 1.029 | 4.89 | 204.6 | 262 | 1,634,820 | — |
| Západ slunce — Vibrant Survival | 0.976 | 1.068 | 4.65 | 215.1 | 241 | 1,536,601 | — |
| Západ slunce — Atmospheric Storm | 1.000 | 1.052 | 4.73 | 211.3 | 243 | 1,546,093 | — |
| Bouřka — Atmospheric Storm | 2.910 | 3.234 | 5.60 | 178.6 | 463 | 2,170,536 | 16.79 MiB |

*Poznámka:* Reálná GPU režie celého shaderového balíku v hlavní pobřežní scéně činí pouze **+0.134 ms až +0.305 ms** (GPU p50), tedy pod 10 % celkového GPU času a hluboko pod limity pro 144+ Hz na RTX 5060.

---

## 4. WebGL2 vs WebGPU (`src/rendering/webgpuExperiment.ts`)

- **WebGL2 (současná produkční cesta):**
  - Plná kompatibilita napříč Chrome/Edge/Firefox/Safari (včetně SwiftShader CI).
  - Všech 3 profilů, *god rays*, silver-lining mraků i zesílených odlesků oceánu je dosaženo čistě ve fragment shaderech WebGL2 (`WorldPostFX.ts`, `atmosphere.ts`) s minimální režií (`+0.13–0.31 ms`).
- **WebGPU (experimentální modul `webgpuExperiment.ts`):**
  - Obsahuje `probeWebGpuSupport()` pro detekci `navigator.gpu` a `WEBGPU_VOLUMETRIC_CLOUDS_WGSL` (compute shader s `@workgroup_size(8, 8, 1)` zapisující do `rgba16float` storage textury).
  - **Přínos WebGPU:** Compute shadery umožňují poloviční/čtvrtinové rozlišení pro skutečné volumetrické mraky (raymarching) a sdílenou paměť bez nutnosti multi-pass ping-pong framebufferů.
  - **Rizika a kompatibilita:** WebGPU v Three.js vyžaduje přechod na `WebGPURenderer` / TSL materiály a ztrátu kompatibility se staršími prohlížeči či částí headless SwiftShader prostředí. Pro v0.19.0 proto doporučujeme zůstat na **WebGL2** a WebGPU ponechat jako budoucí výzkum pro v0.20+.

---

## 5. Doporučené pořadí změn k výběru (seřazeno dle poměru přínos / riziko)

1. **`cinematic-coast` + screen-space `godRays` (`WorldPostFX.ts`)** — Nejvyšší vizuální přínos při režii `+0.134 ms` GPU p50 a nulovém dopadu na texturovou paměť. Nízké riziko.
2. **Vylepšené mraky (*silver-lining*) a oceán (`atmosphere.ts`)** — Okamžitě znatelné zlepšení oblohy a vody bez změny assetů. Nízké riziko.
3. **`atmospheric-storm` pro bouřku a déšť** — Výrazné odlišení bouřkového počasí od běžného dne (`2.910 ms` GPU p50). Nízké riziko.
4. **`vibrant-survival` jako volitelný grafický/barevný styl v nastavení** — Umožní hráčům zvolit živější podání barev. Nízké riziko.
5. **WebGPU compute volumetrické mraky (`webgpuExperiment.ts`)** — Odložit do v0.20+ kvůli přechodu na `WebGPURenderer`.
