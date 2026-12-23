
# Independent Improvement Proposals — Antigravity (`3481b0f8`)

## Co už je v Tidelandu dobré a NEMĚLO by se měnit
- **Striktní validace a migrace savů (`src/save/storage.ts`):** Spolehlivá ochrana proti poškozeným savům i izolace testovacích relací (`testingSessionDirty`).
- **Oddělení produkčního a QA buildu (`VITE_TIDELAND_QA`):** Produkční build je čistý od QA bridge a těžkých `assets-qa/` assetů.
- **Sjednocený `FrameLoop.ts`:** Čistý mechanismus prevence trhání kamery při VSync OFF bez zbytečného zahlcování GPU fronty.
- **Deterministické generování ostrova (`seed`) & cesty mezi POI:** Zachovává identitu světů a kompatibilitu napříč verzemi.

---

## Navrhovaná zlepšení (seřazená podle priority)

### 1. Oddělit F10 terminál od pauzovacího menu (`v0.19` — Vysoká priorita)
1. **Současný stav:** Stisk `F10` zavolá `onTerminalToggled(true)`, které přepne hru do `this.setScreen('pause')`.
2. **Co chybí / vadí:** Pauzovací menu se vykreslí pod oknem terminálu a překrývá UI; navíc vývojář někdy potřebuje sledovat živý svět bez pauzy.
3. **Důkaz:** `src/app/GameApp.ts:480-484`, screenshot `prod-009-terminal-f10-pause-overlap.png`.
4. **Navrhovaná změna:** Přidat samostatný stav overlaye terminálu (odemkne Pointer Lock, ale nespouští `setScreen('pause')`, případně pauzu udělat volitelnou příznakem).
5. **Přínos pro hráče:** Čisté, nepřekryté vývojářské UI.
6. **Náročnost:** Nízká (1–2 hodiny).
7. **Rizika:** Minimální (nutno pohlídat uvolnění myši/klávesnice při otevřeném terminálu).
8. **Priorita:** `v0.19` před vydáním.

### 2. Zvýšit timeout pro CPU-náročné unit testy terénu a vegetace (`v0.19` — Vysoká priorita)
1. **Současný stav:** `terrain-materials.test.ts` a `rb1-vegetation-correctness.test.ts` používají výchozí 5000ms limit.
2. **Co vadí:** Na Windows při plném paralelním běhu nebo pomalejším CPU testy padají na timeout (`5077 ms`, `5330 ms`), přestože logika je správná.
3. **Důkaz:** Běh `npx vitest run` na `3481b0f8` (4 timeouty).
4. **Navrhovaná změna:** Nastavit explicitní `{ timeout: 15000 }` u těchto 3 těžkých integračních testů.
5. **Přínos:** Stabilní CI a lokální validace bez falešných pádů.
6. **Náročnost:** Nízká (15 minut).
7. **Rizika:** Žádná.
8. **Priorita:** `v0.19` před vydáním.

### 3. Vyčistit nepoužívané/přechodné QA generace assetů po finální integraci (`v0.19 / v0.20` — Střední priorita)
1. **Současný stav:** `assets-qa/` + `public/` obsahují ~698 MB binárek napříč generacemi V1–V4 a Industrial.
2. **Co vadí:** Pomalé klonování/worktrees a riziko nechtěného odkazu na starší variantu.
3. **Důkaz:** Inventář binárních aktiv (`BINARY-ASSETS-INVENTORY.csv`: 1 792 souborů).
4. **Navrhovaná změna:** Po schválení finálního vizuálního setu archivovat/odstranit nepoužívané QA meziverze a opravit build varování `./assets/world-art/ui-v19/coast.webp`.
5. **Přínos:** Rychlejší práce s repozitářem a čistší asset pipeline.
6. **Náročnost:** Střední.
7. **Rizika:** Nutné ověřit, že žádný QA skript neodkazuje na odstraněné soubory.
8. **Priorita:** Po uzavření `v0.19`.

### 4. Hloubka survival smyčky & důvod pro průzkum vnitrozemí (srovnání s Rustem) (`v0.21 / v0.22` — Střední priorita)
1. **Současný stav:** Hráč má funkční sběr, Tech Tree (`10` uzlů), zbraně i POI, ale po postavení základní chaty chybí silnější dlouhodobá motivace vracet se do vzdálených biomů.
2. **Co chybí (srovnání s Rustem):** V Rustu hráče táhnou do monumentů unikátní komponenty, radiace/ochranné obleky a postupný tlak na zdroje (upkeep). Tideland je single-player, takže nepotřebuje PvP raidování ani agresivní decay, ale **potřebuje lokální riziko a odměnu v POI**.
3. **Důkaz:** `src/crafting/techTree.ts` (pouze 10 uzlů), `src/survival/`.
4. **Navrhovaná změna:** Přidat unikátní loot tabulky pro vzdálené POI (Highland Relay, Quarry, Stormwatch) navázané na počasí/události a volitelný jemný upkeep/údržbu pro `v0.20–v0.22`.
5. **Přínos pro hráče:** Smysluplná střední a pozdní fáze hry bez kopírování PvP stresu z Rustu.
6. **Náročnost:** Vyšší (design + vyvážení).
7. **Rizika:** Změna ekonomiky surovin musí zachovat kompatibilitu starších savů.
8. **Priorita:** `v0.21` / `v0.22`.

### 5. Deduplikace opakujících se HUD notifikací (`v0.19` — Střední priorita)
1. **Současný stav:** Při opakovaném pokusu o akci (např. těžba stromu bez správného nástroje) se na pravé straně HUD naskládá 5 identických toast notifikací pod sebou.
2. **Co vadí:** Zbytečně zaplňuje pravou část obrazovky stejným textem.
3. **Důkaz:** Screenshot `qa-060-tree-fell-03-falling.png` (5× *"Vezmi si kámen, sekeru nebo krumpáč"*).
4. **Navrhovaná změna:** Sloučit totožné aktivní notifikace v UI frontě (resetovat časovač / zobrazit počítadlo `×N`).
5. **Přínos pro hráče:** Čistší HUD při sběru a boji.
6. **Náročnost:** Nízká (30 minut).
7. **Rizika:** Žádná.
8. **Priorita:** `v0.19` / `v0.20`.
