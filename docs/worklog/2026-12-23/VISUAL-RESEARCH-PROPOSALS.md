# Tideland v0.19.0 — Vizuální výzkum a prototypy (`3481b0f8`)

- **Výchozí kandidát:** `3481b0f8f6fcfe4eb53bad8657c7072266dbecf7` (`transfer/claude-v019-final-integration`)
- **Výzkumná větev:** `research/antigravity-v019-visual-prototypes` (izolovaný worktree `T:\Tideland-Visual-Prototypes`, produkční build nezměněn)
- **Testovací hardware:** Windows 11, Intel Core i5-11400F, NVIDIA RTX 5060 (ANGLE D3D11), `1920×1080`, `High` preset, `VSync OFF`, seed `731942`
- **HTML galerie:** [`test-results/visual-research/GALLERY.html`](../../test-results/visual-research/GALLERY.html)

---

## Návrhy seřazené podle vizuálního přínosu, náročnosti a rizika

| Pořadí | Oblast | Návrh | Vizuální přínos | Náročnost | Riziko | Měřený dopad GPU p50 / p95 (RTX 5060) |
| --- | --- | --- | --- | --- | --- | --- |
| **1** | **Osvětlení & Tone Mapping** | **Varianta B (`lighting-agx-warm`):** zapnutí `candidate` osvětlení, kontaktního stínu, `DepthAO` a **AgX tone mappingu** (`lighting-sunset-agx-warm.png` vs `lighting-sunset-baseline.png`) | **Vysoký** | Nízká | Nízké | `2.24 / 5.64 ms` → **`2.23 / 2.24 ms`** (nulová režie navíc, bez přepalů) |
| **2** | **Voda & Pobřeží** | **Varianta A/B (`water-nordic` / `water-storm-swell`):** Schlick Fresnel odraz oblohy, hloubková absorpce, pěna a dešťové vlny (`water-nordic.png`, `water-storm-swell.png`) | **Vysoký** | Nízká | Nízké | `2.79 / 2.82 ms` → **`2.79 / 2.81 ms`** (`+0.08 ms` v bouři) |
| **3** | **Vzdálený horizont & Hory** | **`horizon-gullies`:** výškový vegetační pás, strže a spodní opar místo hladkých siluet (`horizon-gullies.png` vs `horizon-baseline.png`) | **Vysoký** | Nízká | Nízké | `2.23 / 8.25 ms` → **`2.20 / 2.22 ms`** (`+1` draw call) |
| **4** | **Vegetace & Vítr** | **`envArtShowcase` + průsvit listí:** hustší podrost, stíny `LOD1` korun, `alphaToCoverage` proti třpytění a vítr v čase (`veg-envart-t0..t3.png`) | **Vysoký** | Střední | Střední (paměť +1.33 MiB) | `3.18 / 7.39 ms`, `465` draw calls, `17.79 MiB` |
| **5** | **Menu & Loading** | **Živé 3D menu (`live-menu-orbit`):** pomalá orbitální kamera nad pobřežím v `AgX` (`menu-live-3d-proposal.png` vs `menu-baseline-static.png`) | **Střední–Vysoký** | Střední | Střední (stutter na 60Hz při VSync OFF) | `2.93 / 4.82 ms`, `452` draw calls (`101` RAF Hz) |
| **6** | **Terén & Mokré PBR** | Rozšíření anisotropního filtrování na custom `ShaderMaterial` uniformy + mokrý lesk při dešti | **Střední** | Nízká | Nízké | Bez měřitelného zpomalení GPU |
| **7** | **Počasí & Efekty** | Plynulejší přechody `clear → fog → rain → storm`, objemové vrstvení mraků (`drift2`) a výraznější kouř/jiskry pochodně v noci | **Střední** | Střední | Nízké | Zanedbatelný dopad na GPU |
| **8** | **Kompozice světa** | Větší variabilita menších pobřežních skalek a hustších lesních okrajů kolem POI | **Střední** | Vyšší | Střední (kolize & LOD rozpočet) | Vyžaduje vyvážení `<= 550` draw calls |

---

## Detailní analýza podle oblastí

### 1. Osvětlení (`lighting-aces-candidate` vs `lighting-agx-warm`)
- **Současný stav a problém:** Výchozí `ACESFilmic` tone mapping při nízkém slunci a západu mírně přepaluje světla a má tvrdší přechod do stínu.
- **Konkrétní změna:** Kombinace `candidate` profilu (`DepthAO`, kontaktní shadow bias) a **AgX tone mappingu** (`lighting-agx-warm`).
- **Výsledek a kompatibilita:** Zachovává identické draw calls (`369`) i texturovou paměť (`16.46 MiB`), přitom zklidňuje jasy a zlepšuje čitelnost terénu. Plně kompatibilní se stávajícím `WorldPostFX.ts`.

### 2. Voda (`water-nordic` vs `water-storm-swell`)
- **Současný stav a problém:** Původní mělká voda působí místy ploše a příliš tyrkysově.
- **Konkrétní změna:** Schlick Fresnel (`0.0204`), hloubková absorpce a pobřežní pěna (`water-nordic`), případně zesílené vlnění a dešťové kruhy (`water-storm-swell`).
- **Rizika:** Minimální; na `Low` je `waterDetail = 0.35`, takže drahé oktávy se v nízké kvalitě nepočítají.

### 3. Vítr, Vegetace & Materiály (`veg-envart-t0..t3`)
- **Současný stav a problém:** Kvalitní nové modely V2/V3/V4 jsou částečně izolované v QA showcase; běžné listové karty se mohou při pohybu třpytit.
- **Konkrétní změna:** `alphaToCoverage` + průsvit listí proti slunci + větrná animace v čase (`t = 0.0 s` až `1.5 s` v `shots/veg-envart-t0..t3.png`).
- **Rizika:** Nárůst texturové paměti (`16.46 → 17.79 MiB`) a počtu trojúhelníků (`1.77M → 2.29M`).

### 4. Vzdálený horizont & Hory (`horizon-gullies`)
- **Současný stav a problém:** Vzdálené horské masivy bez `horizonShowcase` působí jako tmavé hladké siluety.
- **Konkrétní změna:** Aktivace procedurálních strží, výškového vegetačního pásu a spodního oparu (`horizon-gullies.png`).
- **Rizika:** Téměř nulová (`+1` draw call, `gpuP50 = 2.20 ms`).

### 5. Menu & Loading (`menu-baseline-static` vs `menu-live-3d-proposal`)
- **Současný stav a problém:** Menu v `3481b0f8` používá statický obrázek `coast.webp` animovaný 2D workerem kvůli stutteru živé vody na 60Hz displejích.
- **Konkrétní změna:** Živá 3D pobřežní scéna s pomalou orbitální kamerou a `AgX` (`menu-live-3d-proposal.png`) nad opraveným `FrameLoop.ts`.
- **Rizika:** Vyšší spotřeba GPU v menu (`2.93 ms` vs ~0 ms u 2D obrázku).
