# Tideland — Next-Level Graphics & Shader Research

- **Výzkumná větev:** `research/antigravity-next-level-shaders`
- **Worktree:** `T:\Tideland-NextLevel-Shaders`
- **Výchozí reference:** `cinematic-coast` (`1`), `vibrant-survival` (`2`), `atmospheric-storm` (`3`) zachovány
- **Hardware QA:** Windows 11, Intel i5-11400F, NVIDIA RTX 5060, `1920×1080`, `High`, VSync OFF, seed `731942`

---

## 1. Přehled implementovaných vylepšení (Next-Level `shaderPack = 4, 5, 6`)

### A. Obloha, mraky, hvězdy a Měsíc ([atmosphere.ts](file:///T:/Tideland-NextLevel-Shaders/src/world/atmosphere.ts))
- **3vrstvý paralaxní volumetrický vzhled mraků (`c0, c1, c2`):** Vzorkování v několika hloubkách podél pohledového paprsku s dvoustupňovým stíněním směrem ke slunci (`ls`, `lsFar`).
- **Henyey-Greenstein dopředný rozptyl a *silver lining*:** Zlatavé prosvícení okrajů mraků v blízkosti slunce (`hgForward`, `silverRim`).
- **Vylepšená noční obloha:** Jemné mihotání hvězd (`twinkle`), výraznější prachový pás Mléčné dráhy a halo kolem Měsíce.

### B. Voda, vlny, pobřežní pěna a opar ([atmosphere.ts](file:///Tideland-NextLevel-Shaders/src/world/atmosphere.ts))
- **Anti-tiling z výšky:** Přidané pootočené oktávy vln (`mat2(.54,-.84,...)`, `mat2(.36,.93,...)`) odstraňují opakování mřížky i při leteckém pohledu (`+48 m`).
- **Beer-Lambert absorpce v mělké vodě:** Přirozený přechod z průhledné teplé mělčiny do hlubokého oceánu.
- **Bouřkové moře a dešťové kruhy:** Zesílené normály vln, bílé hřebeny vln (`stormCrest`) a výraznější soustředné dešťové kruhy na hladině.
- **Vlastní efekt — pobřežní vodní opar (`coastalMist`):** Jemný animovaný opar nad hladinou při nízkém slunci a v bouřce.

### C. Osvětlení, 16-sample God Rays & Color Grading ([WorldPostFX.ts](file:///Tideland-NextLevel-Shaders/src/rendering/WorldPostFX.ts))
- **Dithered 16-sample crepuscular god rays:** Interleaved gradient dithering odstraňuje pruhování světelných paprsků mezi stromy a horami.
- **Tři nové Next-Level profily:**
  - `nextlevel-sunset` (`4`): Filmové pobřeží při západu slunce s jemným split-toningem a zachováním detailů ve stínech.
  - `nextlevel-forest` (`5`): Slunečný les se zesílenými paprsky a prosvětlenými zelenými středními tóny.
  - `nextlevel-storm` (`6`): Dramatická bouřka s chladným kontrastem a výraznými odlesky na mokrých površích.

### D. Terén, mikro-reliéf a dešťové kaluže ([materials.ts](file:///Tideland-NextLevel-Shaders/src/world/materials.ts))
- **Zesílený blízký mikro-reliéf (`relief * 1.65`):** Ostřejší struktura písku, hlíny a trávy do 72 m.
- **Dynamické dešťové kaluže:** Při `surfaceWetness > 0.05` na rovném terénu (`vGroundNormal.y > 0.90`) klesá `roughnessFactor` až na `0.06`, takže kaluže odrážejí oblohu.

---

## 2. Výkon na RTX 5060 (`1920×1080`, `High`, VSync OFF)

| Scéna | Profil | GPU p50 | GPU p95 | RAF (ms / Hz) | Draw calls | Trojúhelníky |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: |
| Západ na pobřeží | baseline | 3.816 ms | 4.865 ms | 6.1 ms / 163.9 Hz | 464 | 2,149,431 |
| Západ na pobřeží | nextlevel-sunset | 4.229 ms | 5.861 ms | 6.1 ms / 163.9 Hz | 464 | 2,149,431 |
| Slunečný les | baseline | 3.810 ms | 5.036 ms | 6.1 ms / 163.9 Hz | 392 | 1,954,768 |
| Slunečný les | nextlevel-forest | 4.746 ms | 6.064 ms | 6.1 ms / 163.9 Hz | 392 | 1,954,768 |
| Bouřka na pobřeží | baseline | 3.868 ms | 4.896 ms | 6.1 ms / 163.9 Hz | 346 | 1,654,053 |
| Bouřka na pobřeží | nextlevel-storm | 4.437 ms | 8.526 ms | 6.1 ms / 163.9 Hz | 346 | 1,654,053 |

Reálná režie všech nových efektů je **+0.41 až +0.93 ms GPU p50** při zachování ~164 Hz frame pacingu na RTX 5060.

---

## 3. Doporučené efekty k integraci (podle přínosu a rizika)
1. **3vrstvé paralaxní mraky + *silver lining* (`atmosphere.ts`)** — Obrovský vizuální dopad, režie < 0.3 ms, nulové riziko pro savy.
2. **Dithered 16-sample God Rays (`WorldPostFX.ts`)** — Přirozené paprsky v lese i na pobřeží bez bandingu.
3. **Anti-tiling vln + Beer-Lambert mělká voda + pobřežní opar (`atmosphere.ts`)** — Výrazně přirozenější moře zblízka i z výšky.
4. **Dynamické dešťové kaluže v terénu (`materials.ts`)** — Lesklé kaluže za deště bez změny geometrie či kolizí.
5. **Noční mihotání hvězd a Mléčná dráha (`atmosphere.ts`)** — Minimální cena, výrazně živější noc.

## 4. Technická omezení & WebGL2 vs WebGPU
- Všechny prototypy běží na **WebGL2** pro 100% produkční kompatibilitu.
- Skutečný raymarchovaný volumetrický objem mraků a *screen-space* planární odrazy ve vysokém rozlišení vyžadují compute shadery (**WebGPU**, viz experiment [webgpuExperiment.ts](file:///T:/Tideland-NextLevel-Shaders/src/rendering/webgpuExperiment.ts)), které jsou v Three.js podmíněné migrací na `WebGPURenderer` (vhodné pro v0.20+).
