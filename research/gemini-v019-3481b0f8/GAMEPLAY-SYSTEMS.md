
# Gameplay Systems & Verification Status (`3481b0f8`)

Legenda stavů:
- **Implementováno a ověřeno ve hře** — potvrzeno živým spuštěním a screenshotem / QA.
- **Implementováno podle kódu** — ověřeno v TypeScript zdrojovém kódu a unit testech.
- **Částečně implementováno** — funkční základ existuje, ale chybí hloubka nebo část mechaniky.
- **Pouze plánováno** — uvedeno v roadmapě (`docs/CHAT-HANDOVER.md`), není v kódu.

| Systém | Stav | Popis & důkazy v kódu / hře |
| --- | --- | --- |
| **Generování světa (Revision 6/7)** | Implementováno a ověřeno ve hře | `src/terrain/island.ts`, `relief.ts`, `roads.ts`. 7 biomů (`COAST`, `TEMPERATE FOREST`, `TEMPERATE GRASSLAND`, `WETLAND / MARSH`, `ARID`, `SNOW / ALPINE`, `ROCKY MOUNTAIN`), více seedů (`731942`, `447701`, `61417`), silnice a POI. |
| **Těžba a sběr surovin** | Implementováno a ověřeno ve hře | Kácení stromů (`tree-fell-01`..`04`), těžba rud (`stone`, `metal`, `sulfur`, `hqmetal`), sběr bobulí a předmětů ze země. |
| **Stavění základny & opravy** | Implementováno a ověřeno ve hře | `src/building/rules.ts`, `grades.ts`, `HammerMenu.ts`. Sockety (`foundation`, `wall`, `doorway`, `door`, `roof`, `stairs`, `pillar`, `window`), upgrade (`wood`→`stone`→`metal`), oprava kladivem, kódový zámek dveří. |
| **Inventář, crafting & Tech Tree** | Implementováno a ověřeno ve hře | `src/crafting/recipes.ts`, `techTree.ts`. 35+ receptů, 10 uzlů Tech Tree (`efficiencyTooling` až `advancedMedicine`), Workbench 1–3. |
| **Zbraně a boj (melee + ranged)** | Implementováno podle kódu | `src/combat/`, `src/rendering/viewmodel/`. Luk, oštěp, sekáček, palice, revolver, brokovnice; viewmodel prototypy a balistika. |
| **Zvířata (Wildlife AI)** | Implementováno a ověřeno ve hře | `src/entities/`, `wildlife-actor.png`. Jeleni/zvířata s hlídkováním, útěkem/útokem a line-of-sight kontrolou. |
| **Survival potřeby & počasí** | Implementováno a ověřeno ve hře | `src/survival/Weather.ts`, `progression.ts`. Zdraví, hlad, žízeň, stamina, chlad/vlhkost, toxicita, oheň, vaření, pochodeň (`torch-night.png`), déšť, mlha, bouřka. |
| **Prostorové audio** | Implementováno podle kódu | `src/audio/AudioMixer.ts`, `synth.ts`, `spatial.ts`. Web Audio `PannerNode`, okluze terénem, syntéza v workeru. |
| **Mapa a navigace** | Implementováno a ověřeno ve hře | `M` mapa ostrova (`map-cs.png`), značení POI a polohy hráče. |
| **Ukládání a migrace savů** | Implementováno a ověřeno ve hře | `src/save/storage.ts`. 5 slotů v `localStorage`, striktní validace schématu (`validateGameState`), izolace QA/Test Mode (`testingSessionDirty`). |
| **Benchmarky (Quick / Cinematic)** | Implementováno podle kódu | `src/benchmark/`, `GameApp.ts`. Deterministický seed `731942`, GPU timer queries (`EXT_disjoint_timer_query_webgl2`), historie běhů. |
| **Base Upkeep & strukturální stabilita** | Pouze plánováno | Plánováno pro `v0.20` (Building 2.0). |
| **Co-op / Multiplayer** | Pouze plánováno | Plánováno pro `v0.24`; aktuálně čistě offline single-player. |
