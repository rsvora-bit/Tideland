
# Roadmap Review (v0.19 – v0.24) vs. Actual Codebase (`3481b0f8`)

| Verze | Cíl v roadmapě (`docs/CHAT-HANDOVER.md`) | Skutečný stav na `3481b0f8` | Rizika a poznámky |
| --- | --- | --- | --- |
| **v0.19** | Finish Player Experience (`CP01`–`CP08`) | Většina `CP01`–`CP07` je implementována (startup recovery, pohyb/physics, viewmodel prototypy, spatial audio, harvesting feedback, tech tree + crafting, resource ownership). `transfer/claude-v019-final-integration` přidává playtest hotfixy (frame pacing, menu obrázek, settings search, rock seating). | **Nebylo sloučeno do `dev`**, chybí finální RTX 5060 benchmark schválení a Full Release QA (`CP08`). Na Apple M5 2 z 5 běhů překročily předběžný p95 limit `14.5 ms` (`15.85`, `17.35 ms`). |
| **v0.20** | Building 2.0 (podpora, oprávnění, upkeep) | V `v0.19` existuje základní socketové stavění (`foundation`, `wall`, `doorway`, `door`, `roof`, `stairs`, `pillar`, `window`), upgrade (`wood`→`stone`→`metal`), oprava kladivem a kódový zámek dveří + `homesteadCore` maják. **Upkeep a strukturální stabilita/podpora ještě neexistují.** | Nutné opatrně migrovat `GameState.structures` při zavedení upkeepu. |
| **v0.21** | Survival & Economy | Základní hlad, žízeň, stamina, teplota/vlhkost, oheň/vaření, pec, sběrač deště, recycler a Tech Tree (`10` uzlů) existují. | Chybí hlubší ekonomika surovin a důvod k opakovanému návratu do vzdálených biomů. |
| **v0.22** | Living Island | Existují POI lokace, události (`Stormwatch`, `Breakwater`), zvěř (`wildlife`) a počasí. | AI zvěře a dynamické události jsou stále relativně jednoduché. |
| **v0.23** | Original Visual Overhaul | Velké množství V2/V3/V4/Industrial QA/DEV assetů v `assets-qa/`, část již v `public/assets/world/`. | Část assetů je stále jen v QA/DEV (`envArtShowcase`, `landscapeShowcase`, `industrialArtShowcase`). |
| **v0.24** | Co-op prototype | Pouze plánováno; hra je čistě single-player v prohlížeči (`localStorage`). | Přechod na server-authoritative model bude vyžadovat oddělení `Simulation` od `THREE`/`DOM` (částečně už připraveno). |
