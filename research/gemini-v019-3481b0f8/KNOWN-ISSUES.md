
# Known Issues & Audit Findings (`3481b0f8f6fcfe4eb53bad8657c7072266dbecf7`)

## A. Potvrzené chyby (doložené kódem nebo měřením)

1. **Překryv F10 terminálu a pauzovacího menu** *(Potvrzeno v kódu i na screenshotu)*
   - **Kde:** `src/app/GameApp.ts:480-484` (`onTerminalToggled`)
   - **Popis:** Při otevření vývojářského terminálu (`F10`) metoda `onTerminalToggled(true)` volá `this.setScreen('pause')`. Pod terminálem se tak zobrazí celé pauzovací menu a UI se překrývá.
   - **Důkaz:** `prod-009-terminal-f10-pause-overlap.png`.

2. **Nerozlišená cesta k obrázku při Vite buildu** *(Potvrzeno při `vite build`)*
   - **Kde:** CSS / UI odkaz `./assets/world-art/ui-v19/coast.webp`
   - **Popis:** Vite během `dist-prod` i `dist-qa` buildu hlásí: `./assets/world-art/ui-v19/coast.webp didn't resolve at build time, it will remain unchanged to be resolved at runtime`. Funguje pouze pokud je soubor přesně v `public/assets/world-art/ui-v19/coast.webp`.

3. **Timeout 3 unit testů při výchozím 5000ms limitu na Windows** *(Potvrzeno při `npx vitest run tests/unit`)*
   - **Kde:** `tests/unit/materials/terrain-materials.test.ts:28,42` a `tests/unit/world/rb1-vegetation-correctness.test.ts:124`
   - **Popis:** Testy generující 2048px procedurální textury nebo celý svět Revision-6 v jednom testu překročí výchozí 5000ms timeout Vitestu na Windows CPU i při izolovaném běhu. Vyžadují explicitní timeout (např. `15000 ms`).

4. **Opakované spuštění nové hry ve stejném browser kontextu vyvolá potvrzovací dialog přepsání** *(Potvrzeno při QA)*
   - **Popis:** Pokud už je slot 1 obsazený, kliknutí na slot při nové hře vyžaduje potvrzení přepsání (`newGameConfirm`), což může zdržet automatizaci bez vyčištění `localStorage`.

5. **Limit GPU p95 na Apple M5 (`14.5 ms`) překročen ve 2 z 5 běhů** *(Zaznamenáno autorem v `docs/worklog/2026-12-23/FINAL-PLAYTEST-HOTFIX.md`)*
   - **Popis:** Na M5 naměřeno `15.85 ms` a `17.35 ms` při VSync OFF; autor uvádí jako pravděpodobnou příčinu podtaktování GPU při mezerách v novém `FrameLoop`.

6. **Dva rozsahy `development-island-qa` (`world` a `vegetation`) a `terrain-tiling-qa` hláseny jako nestabilní/selhávající** *(Zaznamenáno v `FINAL-PLAYTEST-HOTFIX.md:56-60`)*

## B. Podezření & architektonický dluh

7. **Velký monolitní `GameApp.ts` (1 193 řádků) a `environment.ts` (1 398+ řádků)**
   - I po částečném rozdělení obsahuje `GameApp.ts` herní smyčku, QA bridge (`window.__TIDELAND`), správu savů, správu vstupů i orkestraci UI.
8. **Velký objem duplicitních / přechodných QA assetů (`~698 MB` v `public/` + `assets-qa/`)**
   - Vedle produkčních assetů v `public/assets/` leží v `assets-qa/` více generací (`models/`, `models-v2/`, `models-v3/`, `models-ind/`, `textures/`, `textures-v2/`, `textures-v3/`, `textures-ind/`), což zvyšuje velikost repozitáře a náročnost údržby.
9. **Chybějící reálné vypnutí VSync v prohlížeči**
   - Prohlížeče řídí prezentaci přes compositor obnovovací frekvence displeje (`requestAnimationFrame`); volba "VSync OFF" v nastavení ovládá pouze vkládání mezisnímků (`FrameLoop.ts`), nikoli skutečný hardware VSync.
