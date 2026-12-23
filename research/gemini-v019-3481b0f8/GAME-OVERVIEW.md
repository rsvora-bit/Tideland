
# Game Overview — Tideland (`3481b0f8f6fcfe4eb53bad8657c7072266dbecf7`)

## 1. Identita a žánr
**Tideland** je originální single-player 3D survival hra v prohlížeči (TypeScript, Three.js `0.180.0`, Rapier3D `@dimforge/rapier3d-compat 0.19.0`, Vite `7.1.5`). Hráč ztroskotá na procedurálně generovaném ostrově a postupně sbírá suroviny, buduje základnu, zkoumá technologie a přežívá vlivy počasí a nebezpečí ostrova.

## 2. Technologický stack
- **Jazyk & Build:** TypeScript `~5.9.3`, Vite `^7.1.5`, ES Modules.
- **3D Engine:** Three.js `^0.180.0` (WebGL2, `PCFSoftShadowMap`, `ACESFilmicToneMapping` / volitelně `AgXToneMapping`, vlastní `WorldPostFX` s `DepthAO`, `UnrealBloomPass`, `FXAAShader` a `OutputPass`).
- **Fyzika & Kolize:** Rapier3D (`@dimforge/rapier3d-compat ^0.19.0`) s pevným krokem a oddělenou `Simulation`.
- **Zvuk:** Web Audio API (`AudioMixer.ts`) s `PannerNode` prostorovým zvukem, okluzí terénem a procedurální syntézou v Web Workeru (`synthWorker.ts`).
- **Ukládání:** `localStorage` s 5 chráněnými sloty a verzovanou validací/migrací (`src/save/storage.ts`).
- **Testování:** Vitest `^4.1.11` (`166` unit testových souborů) + Playwright (`@playwright/test ^1.55.0`) pro hardwarové a SwiftShader QA.

## 3. Základní herní smyčka
1. **První minuty:** Hráč začíná na pobřeží (seed např. `731942`) s kamenem a pochodní. Sbírá naplavené dřevo, kameny, bobule a rostliny.
2. **Nástroje a těžba:** Vyrobí sekeru (`hatchet`), krumpáč (`pickaxe`), stavební plán (`plan`) a kladivo (`hammer`). Těží stromy, kámen, železnou rudu, síru a HQ metal.
3. **Přežití:** Sleduje zdraví, žízeň, hlad, staminu, teplotu/chlad, vlhkost a toxicitu; staví ohniště (`campfire`), vaří maso/vodu, staví sběrač deště (`rainCollector`) a pec (`furnace`).
4. **Progres & POI:** Prozkoumává POI (Breakwater, Tidal Survey Pier, Highland Relay, Stormwatch, Quarry), recykluje nalezené komponenty (`machineParts`, `gears`, `wiring`, `techParts`), staví Workbench 1–3, odemyká Tech Tree (`10` uzlů) a vyrábí pokročilé zbraně (`bow`, `spear`, `salvageRevolver`, `fieldShotgun`, `quarryMaul`), zbroj a elektřinu (`generator`, `powerSwitch`, `lamp`).
