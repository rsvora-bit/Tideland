# v0.22 · Zahrada

**Stav: hotovo a zapojeno do hry.** Ověřeno na RTX 5060 (Chrome, ANGLE D3D11) skriptem `scripts/qa/world/garden-qa.mjs`, 8 z 8 kontrol. Vzhled čeká na schválení.

## Jak to funguje

| Věc | Chování |
| --- | --- |
| Velký záhon, malý záhon | 9 a 3 políčka. Velký chce ponk 1 a Field Workshop, malý jde vyrobit hned. Nejvýš 24 záhonů v okruhu 60 m. |
| Semena | Bobule, řebříček, len. Asi každá čtvrtá divoká rostlina dá jedno; sklizeň vrátí 1–2. |
| Růst | Řebříček 25 min, bobule 32 min, len 40 min herního času. Sklizeň zdravé rostliny je dvojnásobek divoké: 6 bylin, 8 plodů, 50 vlákna. |
| Voda | Plná půda vydrží 25 min. Zalévá konev (9 dávek), kanystr, vak, déšť bez střechy a sběrač deště do 6 m. |
| Sucho a mráz | Suchá rostlina neroste a slábne až na 35 % sklizně, neuhyne. Mráz růst jen zastaví, střecha chrání. |
| Čas | Vše běží v kroku simulace. Pauza ani hodiny počítače nic nemění; dlouhý krok dá stejný výsledek jako mnoho krátkých. |

Vazba na míchací stůl: z bylin a plodů zahrady se vaří stávající čaje a tablety. Nový čaj záměrně nepřibyl, výnosy a ceny ostatních receptů se nezměnily.

## Moduly

- `src/survival/garden.ts` – pravidla a kontrola uložených dat, bez vykreslování.
- `src/survival/gardenPanel.ts`, `StationUI.ts` – okno záhonu.
- `src/app/GardenService.ts` – ovládání ve světě, zvuky, střecha a mráz.
- `src/survival/GardenRenderer.ts` – půda a rostliny jako instance, tři úrovně detailu. Přestaví se jen při změně fáze, vlhkosti nebo vzdálenosti; vítr počítá grafická karta.
- `tools/world-art/build_garden_v22.py` → `garden_v22.glb`, `items_v22.glb`, `icons-v22`. Vlastní procedurální modely bez cizích předloh, licence projektu.

## Ukládání

Záhon je stanice s nepovinným polem `garden: {water, plots[]}`. Starší uložení se nemění. Poškozená data odmítne `validGarden`. Uložení se zahradou starší verze hry neotevře, protože nezná nové předměty.

## Omezení

- Rostliny nemají kolizi, záhon ano.
- Peří a sedlo jsou připravené předměty: peří dávají slepice, sedlo patří ke koním.
