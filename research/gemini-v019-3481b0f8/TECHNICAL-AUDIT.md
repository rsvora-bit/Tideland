
# Technical Audit — Tideland (`3481b0f8f6fcfe4eb53bad8657c7072266dbecf7`)

## 1. Architektura a herní smyčka
- **Silná stránka:** Oddělení `FrameLoop` (`src/app/FrameLoop.ts`) od `Simulation` (`src/simulation/`) a fyziky (`@dimforge/rapier3d-compat`). Nový `FrameLoop` v `3481b0f8` kreslí vždy jeden snímek na display refresh (`setAnimationLoop`) a při `VSync OFF` vkládá mezisnímky přes `MessageChannel` pouze pokud GPU není zaneprázdněná (`!busy()`) a zbývá časový rozpočet (`spare()`).
- **Technický dluh:** `src/app/GameApp.ts` (1 193 řádků) a `src/rendering/environment.ts` (1 398+ řádků) zůstávají velmi rozsáhlé soubory kombinující herní logiku, správu zdrojů i rozsáhlé `window.__TIDELAND` QA rozhraní.

## 2. Renderování, Three.js, LOD a materiály
- **Postprocessing (`src/rendering/WorldPostFX.ts`):** `RenderPass` → `DepthAO` → `UnrealBloomPass` → `gradingShader` → `OutputPass` → `FXAAShader` běží pouze na `High` a `Ultra`; `Low` a `Medium` používají přímou cestu rendereru.
- **KTX2 & Asset Pipeline (`src/rendering/developmentKtx2Loader.ts`, `assets-qa/`):** Podpora Basis/KTX2 transkódování s fallbackem na `.webp`. V repozitáři však koexistuje velké množství přechodných QA generací (`models/`, `models-v2/`, `models-v3/`, `models-ind/`), celkem `~698 MB` binárek v `public/` + `assets-qa/`.
- **Build varování:** Vite při produkčním i QA buildu hlásí nerozlišenou runtime cestu `./assets/world-art/ui-v19/coast.webp`.

## 3. Fyzika, kolize a usazení objektů
- **Pozitivum:** `3481b0f8` sjednocuje usazení skal a rud na terén (`rock-seating.test.ts`), přidává kolizory pro padlé lesní klády a odstraňuje levitující vzorky z Development Islandu (`0` skal > 5 cm nad zemí na Dev Islandu).
- **Omezení:** Vzdálené hory (`horizon.ts`) jsou tvořeny jednoduchými geometrickými vrstvami bez detailní geometrie.

## 4. Ukládání, bezpečnost a odolnost savů
- `src/save/storage.ts` provádí důkladnou typovou a rozsahovou validaci (`validateGameState`, kontrola `seed`, `timeOfDay` `0..24`, `weather.kind`, `tech.unlocked <= 32` bez duplicit) a bezpečnou migraci (`migrateState`).
- **Testing Mode ochrana:** `testingSessionDirty` spolehlivě blokuje zápis do hráčských slotů po zapnutí testovacích příkazů nebo Development Islandu.

## 5. Uživatelské rozhraní a vstupy
- Kompletní česká i anglická lokalizace včetně vyhledávání v nastavení.
- **Potvrzená chyba (`GameApp.ts:480-484`):** Otevření terminálu `F10` přepne obrazovku na `pause` (`this.setScreen('pause')`), takže se pod terminálem zobrazí pauzovací menu.

## 6. Testy a CI
- `npx tsc --noEmit`: **PASS** (0 chyb).
- `npx vitest run tests/unit`: **1 150 passed | 1 skipped | 4 timeouted (5000 ms)** při paralelním běhu; v izolovaném běhu prošel `world-art.test.ts` (47/47), zatímco `terrain-materials.test.ts` (2 testy) a `rb1-vegetation-correctness.test.ts` (1 test) vyžadují vyšší timeout než výchozích 5000 ms na Windows CPU.
- Produkční build (`VITE_TIDELAND_QA=0`) + `scripts/check-no-qa-bridge.mjs`: **PASS** (žádný QA bridge ani chyby v produkci).
