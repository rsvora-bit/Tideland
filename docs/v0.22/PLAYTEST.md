# v0.22 · Měření a playtest na Windows

## Výchozí stav před v0.22

Commit `d1ef11ef`, 2026-12-30. RTX 5060, Windows 11, Chrome 159 **bez okna (headless)**, ANGLE Direct3D 11, VSync vypnutý ve hře i v prohlížeči, seed 731942, High, 1280×720, 3 s na místo, jinak nevytížený počítač. Časovač grafické karty byl dostupný a platný.

*Snímek* je čas mezi dvěma animačními snímky, ne čas grafické karty. Obě hodnoty se nesmí zaměňovat.

| Místo | FPS | Snímek p95 | 1% low | GPU p50 / p95 | Volání | Trojúhelníky |
| --- | --- | --- | --- | --- | --- | --- |
| Výchozí pláž | 111,7 | 11,5 ms | 61,8 | 3,01 / 3,97 ms | 423 | 2,39 M |
| Nejhustší les | 114,3 | 11,4 ms | 81,1 | 3,11 / 4,00 ms | 408 | 2,07 M |
| Large Oil Rig | 129,6 | 10,0 ms | 83,7 | 2,88 / 3,22 ms | 253 | 0,64 M |
| Metro, 6 vypínačů | 93–103 | 12,2–13,0 ms | 70–78 | 3,59–4,11 / 3,89–4,71 ms | 453–622 | 1,19–2,16 M |

Závěr: na této sestavě brzdí procesor, grafická karta má velkou rezervu.

Zopakování: `scripts/qa/rendering/scene-cost-qa.mjs`, podmínky jsou v jeho záhlaví.

## Kontroly na D3D11 (výchozí commit)

| Oblast | Skript | Výsledek |
| --- | --- | --- |
| Rošty Large Oil Rigu, průhlednost a chůze | `large-rig-qa.mjs` | 4 z 4 |
| 33 vypínačů včetně metra a plošin | `switches-qa.mjs` | 2 z 2 |
| Zhasnutí vlaku se stanicí | `dark-station-qa.mjs` | 2 z 2 |

## Měření po dokončení funkcí

2026-12-30, stejný počítač, prohlížeč a nastavení jako výchozí stav, 3 s na místo. Sestavení QA z pracovní kopie commitu `288b0a06`.

| Místo | FPS | Snímek p95 | 1% low | GPU p50 / p95 | Volání | Trojúhelníky |
| --- | --- | --- | --- | --- | --- | --- |
| Výchozí pláž | 114,8 | 11,3 ms | 76,8 | 3,13 / 3,62 ms | 421 | 2,39 M |
| Nejhustší les | 115,6 | 11,0 ms | 83,5 | 3,16 / 3,81 ms | 415 | 2,01 M |
| Large Oil Rig | 128,8 | 9,9 ms | 88,3 | 2,94 / 3,25 ms | 255 | 0,64 M |
| Dvůr Outpostu | 97,4 | 12,9 ms | 72,1 | 3,89 / 4,57 ms | 523 | 2,59 M |
| Paluba nákladní lodi | 124,4 | 11,1 ms | 42,9 | 2,63 / 3,45 ms | 296 | 0,88 M |
| Metro, 6 stanic | 91–100 | 12,6–13,3 ms | 71–74 | 3,71–4,26 / 4,28–4,94 ms | 495–665 | 1,22–2,18 M |

Rozdíly na původních místech jsou v rozsahu běžného kolísání, zrychlení z nich nevyvozujeme. Metro překračuje 550 volání stejně jako před v0.22. Dvůr Outpostu je těsně pod limity. Nízké 1% low na lodi vzniklo hned po načtení paluby; příčina nebyla zjišťována.

## Kontroly na D3D11 po dokončení funkcí

| Oblast | Skript | Výsledek |
| --- | --- | --- |
| Large Oil Rig: pohled, chůze z vody k trezoru, průlez v dřepu, smrt | `large-rig-qa.mjs` (`PART=look, walk, shaft, death`) | 4/4, 22/22, 10/10, 7/7 |
| Vypínače a stanice metra | `switches-qa.mjs`, `dark-station-qa.mjs` | 2/2, 2/2 |
| Nákladní loď | `ship-v22-qa.mjs` | 17/17 |

Vše běželo bez okna. Full Release QA **neproběhla**.

## Úkoly pro Codex: hraní na RTX 5060 v okně

1. Nový svět, 30 minut běžné hry: pohyb, zahrada, první zvířata, plynulost.
2. Outpost ve dne a v noci: obchod, tasení zbraně, výstraha a palba stráží.
3. Kůň: ochočení, sedlo, cval lesem, kopec, brod, uložení a načtení v sedle.
4. Žralok, krokodýl a zmije: je výstraha před útokem včas vidět a slyšet?
5. Loď (první připlutí po 50 minutách hry): příjezd, člun u schodů, stráže, trezor, siréna, odplutí s hráčem na palubě. Poslechnout sirénu, motor a poplach. Zkusit jiný seed než 731942.
6. Rošty Large Oil Rigu a pátá stanice metra v okně: blikání, průhlednost.
7. Kopie savu z v0.21: otevřít, uložit, znovu načíst.
8. Měření v okně: `TIDELAND_QA_HEADED=1` a `scene-cost-qa.mjs`, 3 běhy.
9. Přístav: loď u mola, lávky, pojistka v celnici, páka jeřábu, bedna; vyložení a odplutí s hráčem na molu.
10. Balón: výroba, start, let nad lesem, přistání na souši i na vodě, bouřka, uložení a načtení za letu. Poslechnout hořák.
11. Vraky: potopit se s maskou a lahví, proplout strojovnu, kabinu i nádrž, najít truhlu a včas se vynořit.
12. Bouřka: vyčkat na zásah stromu, sledovat požár, déšť a spálené místo; ověřit, že stavba neshoří.
13. Průzkum: souprava na rudu, vysílačka, zápisník a stopy ve sněhu; tři úkoly v Outpostu.
14. Fyzika v klidu: stát chvíli bez pohybu a pak hned skočit, položit stěnu, shodit předmět, nastoupit do člunu a jet vlakem. Nic nesmí propadnout ani se zaseknout.

## Kontroly po fázi 2 (2026-12-30)

- Jednotkové testy (před hotfixem): 2342 prošlo, 1 přeskočený. Typy a produkční sestavení v pořádku.
- Ve hře po optimalizaci prošly: vlaky, kolo, čluny, kontejnery a vaření, sběr, Harbor, nákladní loď, balon, vraky, Large Oil Rig, Outpost a úkoly, stavění, průzkum a vysílačka, jízda a uložení.
- Opraveno 31. 12. 2026: `gameplay/marks-throwing-qa.mjs` teď míří na skutečné místo zásahu a prochází 41/41. Dřív neprošla: selhává i na sestavení před fází 2. Kontrola míří na myšlenou rovinu křížku; ve vydřené síře rána dopadne 1,02 poloměru od středu místo 0,75 a hra ji správně nepočítá jako přesnou. Opravit je potřeba míření kontroly.
- `world/old-save-qa.mjs`: 31. 12. 2026 prošly světy z v0.20.0 i v0.21.0, každý 9/9. Nespuštěno: Full Release QA.

## Hotfix a hluboké metro: co vyzkoušet

Potřebuješ **nový svět** (loď, Harbor a hluboké metro ve starších nejsou). Konzole je F1.

1. `testmode on`: nesmrtelnost, všechny recepty, výroba a stavění zdarma. `craft off` vrátí skutečné ceny. Hra se v testmode neukládá, `testmode off` vrátí uložený svět.
2. `ship dock`: loď za 12 sekund zastaví v přístavu. `ship call` ji pošle běžnou rychlostí (2 minuty). Na mapě (M) je čárkovaná trasa.
3. Vlak: projeď výhybky na plný výkon. Má zaznít výstražný zvuk a vlak nemá zpomalit. V ostrých obloucích zpomaluje dál.
4. Hluboké metro: sejdi z Harboru, projeď se na malý ostrov a vyjdi nahoru.
5. Stromy zblízka, hlavně ohnuté větrem. Kontejnery v Harboru: otevřít, zavřít, projít. Okna: rozbít.
6. Bouřka: má přicházet postupně a nemá pršet skrz koruny.

Zvuky (výstraha před výhybkou, siréna lodi) nikdo zatím neposoudil sluchem.
