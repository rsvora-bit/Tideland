# Backlog of v0.20: work packages

IDs such as B1 or E4 and their criteria are in the [main plan](../V0.20.0-WORLD-SURVIVAL-OVERHAUL-PLAN.md); T1 to T8 in the [crafting tree](CRAFTING-TREE.md). This page says who does what, in which files and in which order. The current state of each line is in [AREAS](AREAS.md).

Each package ends with tests, a picture from the game where something is seen, an entry in [CHAT-HANDOVER](../CHAT-HANDOVER.md), and Roman's look before anything visual becomes the default.

## Who owns which files

| Agent | Role | Writes only in |
| --- | --- | --- |
| **Claude Code** | gameplay, saves, interface, documents; the only one who integrates | `src/**` except the two rows below, `tests/`, `docs/` |
| **Models and icons** (Claude Code since 2026-12-25; Codex only when Roman assigns it) | models, icons, catalogue data, scripts that check them | `tools/world-art/*_v7*`, `assets-qa/env-art/models-v7/`, `public/assets/world-art/models-v7/`, new files in `icons-v4/`, `docs/v0.20/data/` |
| **Antigravity** | graphics prototypes and checks in the game | one prototype branch approved by Roman; `docs/worklog/<date>/` for reports |

Two agents never have the same file open. `src/app/GameApp.ts`, `src/core/types.ts`, `src/items/*`, `worldArtCatalog.ts` and `package.json` belong to Claude; others write down what they need there.

## Claude Code

| WP | Content | After | Files | Visual check | Main risk |
| --- | --- | --- | --- | --- | --- |
| W01 | B1 spatial index, random test against the full search | – | `src/building/rules.ts`, new `src/building/spatialIndex.ts` | – | snap differs in a rare case |
| W02 | Test base of 400 pieces as a save, measured before and after | W01 | `tests/fixtures/`, `scripts/qa/` | four cameras | a base no player would build |
| W03 | B2 instanced drawing | W02 | `StructureRenderer.ts` | same picture at the four cameras | aim and damage look |
| W04 | Entry of `models-v7`: loader, `glass` slot, empty places for new ItemIds behind a QA switch | – | `src/rendering/envArt/` | Development Island | production must not load it |
| W05 | B3, B4 support and collapse; old pieces stay up | W01 | `src/building/`, `src/save/` | recording of a collapse | **old bases** |
| W06 | B5 to B10 pieces, ghost, hammer | W03, W05, X05 | `src/building/` | each piece in three grades | sockets of triangles |
| W07 | H1 to H3 shelter, warmth, rain sound | W01 | `src/survival/`, `src/audio/` | – | cost of the test per frame |
| W08 | H4 to H6 beacons, sorting, names, locks | W01 | `security.ts`, `inventory/`, `ui/v19/` | both languages at 1280 px | lost or doubled items |
| W09 | Materials and recipes of stage 3, balance table and simulation (E6) | W04 | `items/`, `crafting/`, `config/gameplay.ts` | icons | first half hour gets slower |
| W10 | E1 to E3 power network and sources | W04 | new `src/survival/power.ts` | lamps in a dark base | old generators |
| W11 | E4, E5 repair bench, large processor, rack, stove, bed, collector | W09, X03 | `stations.ts`, `StationUI.ts` | each station in use | screens in both languages |
| W12 | T1 to T8 tree and stations | W09 | `src/crafting/` | 1280, 1920, 2560 px | clutter |
| W13 | L1 to L4 growth and ore renewal | W01 | `renewal.ts`, vegetation | time lapse | size of saves |
| W14 | **done except single vehicles** · L5, L6, E7 containers, vehicles, places | X04 | `containers.ts`, `outposts.ts`, `landmarkSites.*` | 20 seeds from above | new world revision only |
| W15 | Integration of approved graphics (G1 to G12) | A01 to A06 | `src/rendering/`, `src/world/` | fixed cameras | frame time on the M5 |
| W16 | Stage 7: whole test, documents, release candidate | all | – | playtest | – |

W01, W04 and the T2, T3 part of W12 need nothing else and can start first.

## Models and icons

Done by Claude Code by Roman's decision of 2026-12-25. Details in [HANDOFF-CODEX.md](HANDOFF-CODEX.md).

| WP | Content | After |
| --- | --- | --- |
| X01 | checking script `check_v7.mjs` and contact sheet | – |
| X02 | first batch: materials and food (small, simple) | X01 |
| X03 | tools, clothing, stations | X02 approved |
| X04 | containers, vehicles, places | X02 approved |
| X05 | building pieces in three grades | exact socket sizes from W01 |
| X06 | rework of 18 weak models and 4 weak icons | X02 approved |

## Stage 8 — the island as a whole (Claude Code)

| WP | Content | State |
| --- | --- | --- |
| X1 | water | done |
| X2 | transport graph and ground, caves planned with it | graph and ground done in every new world, caves included |
| X3 | roads, bridges, poles, scrap | done in every new world; frame time not measured |
| X4 | railway, metro, train | done in every new world; frame time not measured, not played by the owner |
| X5 | caves and old mines | done in every new world; frame time not measured |
| X6 | fishing | done; not played by the owner |
| X7 | gathering, renewal | done in every new world; frame time not measured |
| X8 | small places and a world event | built: lighthouse, petrol station, substation with power to restore; supply plane with parachute and smoke ([rules](WORLD-EVENTS.md)); world renewal checked, no gap found. The owner has not seen or heard it in the game yet |
| X9 | postponed ideas | built: lids, nailed crates and pry bar, names in the binoculars, crafting from chests, water wheel, barrel fire, floating debris, zip line ([rules](CAMP-EXTRAS.md)). The owner has not seen it in the game yet |
| X10 | graphics | done: snow without moss and tufts, slim cattails, light under station and petrol station lamps, lying glass, brown shrub stems done; styles, Low to Ultra and rain seen in pictures. wind, shadows and pop-in on a meadow walk checked. Grass lies flat round things on the ground, so small ones are seen (before, about ten of 55 were lost in it). All 55 new items looked at in the hand and on the ground, 17 stations standing, the lying pane from above; no pop-in in a wood or along a road (`pop-in-qa.mjs`) |
| X11 | atmosphere of the metro | built in every new world; frame time not measured, sounds not judged by ear |
| X12 | map: surface and underground | done, see `reports/TRANSPORT.md` |
| X13 | Development Island: transport and water area | done: land in the east with a closed railway, terminal, all engines and wagons, metro station, roads, three bridges, river, lake, powered places, supply plane; zones O to S |
| X12b, X13b | exploring the underground in Fly Mode (owner, 2026-12-25): fly below the ground and see the real metro, tunnels, stations and railway from below, from the side and from afar; see-through or hidden ground; the line and the names of the stations marked; data of the world and the graph of map M; only in Fly/Development, normal play and its savings unchanged | built and checked on the big island and the Development Island (`underground-flight-qa.mjs`, 11 of 11 each); not played by the owner |
| X14 | four pictures, README and web | done with O-H; waits for Roman's look |
| X15 | holes in walls and ground along the railway | done in every new world: closed on five islands by scan; not played by the owner |
| X16 | cab of the train | goes on as X21 and X22 |
| X17 | stations, car parks, signs | done, see `reports/TRANSPORT.md` |
| X18 | double track | done, see `reports/TRANSPORT.md` |
| X19 | engine and horn | goes on as X25: the synthetic sounds were rejected, now real CC0 recordings; the owner has the samples |
| X20 | river above the ground | done: no hanging edge on five islands by scan; not played by the owner |
| X21 | trains: types, wagons, models | built |
| X22 | trains: view and instruments | built |
| X23 | trains: coupling, mass, saves | built |
| X24 | trains: freight and terminal | done, see `reports/TRANSPORT.md` |
| X25 | trains: engines, horn, lights | built, sounds wait for the owner |

## Stage 9 — the ocean (approved by the owner on 2026-12-25; Claude Code)

World revision 13, given to every new game since 2026-12-26. Old saves keep their own island; a development or QA build still makes the one before with `?world=12`. Rules and numbers: [OCEAN](OCEAN.md).

| WP | Content | State |
| --- | --- | --- |
| O-A | inventory of water queries, revision 13, baseline | done; frame time of the finished sea is measured in O-G |
| O-B | deep and wide sea, light under water, plants, rocks, fish | done; sun rays under water added 2026-12-26 (one draw, only for an eye under water); the wreck on the shore and the sunken boat cover the coastal wrecks, no more are planned |
| O-C | underwater laboratories: graph, rooms, moonpool, puzzle, loot, map | built and walked through in the game; waits for Roman's play test; frame time in O-G |
| O-D | diving: tank, mask, fins, air refill | done and checked in the game (`diving-qa.mjs`); waits for Roman's play test |
| O-E | kayak, motor boat, fast boat, one-seat submarine | done and checked in the game (`craft-qa.mjs`, 42 checks); waits for Roman's play test |
| O-F | bicycle, salt water, sea area on the Development Island | done and checked in the game (`bike-qa.mjs`, `island-sea-qa.mjs`); waits for Roman's play test |
| O-G | saves, performance, integration, revision 13 for every new game | done on the M5, numbers in [OCEAN](OCEAN.md); RTX 5060 not measured |
| O-H | pictures for README and web, hand-over (takes over X14) | done: 12 pictures with lossless originals and web sizes, README, development section of the website, [Windows guide](WINDOWS-PLAYTEST.md); Roman's look at the pictures and at the new storm foam is open |

## Playtest of 2026-12-26: hotfixes, snow, benchmarks (Claude Code)

Order by Roman: HF1, HF2, HF3, SN, the rest of the ocean, BM, FI. His screenshots did not arrive; the faults were found from his descriptions.

| WP | Content | State |
| --- | --- | --- |
| HF1 | water at the coast, lighthouse roof, road bridges, level crossings, bright patches of the metro | done |
| HF2 | zip line: hands on the grip, no jitter; trains go on without a driver and stop safely; points with A and D from the cab; faster engines; wheel sounds by speed, joints, points, bridges and tunnels | done, sounds not yet heard by a person |
| HF3 | Development Island: paths between all zones; frame time measured before and after with the same cameras | done; menu start over its budget, see below |
| SN | snowfall that comes and goes slowly, lies on ground, roofs, trees and roads, melts, is saved; sample on the Development Island | done |
| BM | seventeen new benchmark scenes with previews from the game, grand test of 31 scenes, own choice by previews; quick and cinematic unchanged (`src/app/benchmark/BenchmarkTour.ts`, check `benchmark-view-qa.mjs` with mode `grand` or `custom`). Found on the way and fixed: green floors in laboratories since HF1, hard edge of the sea in river mouths, stopped clock of the ocean during a benchmark | done |
| FI | sixteen pictures from the running game in README and website, guide and hand-over; budgets of the M5 pass (GPU p50 9.09, p95 10.74 ms, 524 draws, 2,586,874 triangles, menu start 5,316 ms) | done; Full Release QA passed on `d47fba40` ([32 of 32 jobs, none skipped](https://github.com/rsvora-bit/Tideland/actions/runs/51919980499)) |

What HF1 found:

- **Water:** both rivers of the Development Island were closed from the sea by walls of sand built up in the water. Rivers of new islands were open already. Guard rails went on under the bridges along the river bed and lay in the water like a tin trough; this fits what Roman saw best.
- **Bridges:** the top of every road bridge was inside out, so one saw into the slab; the new deck carries the same asphalt as the road. The river bridge lay 70 cm under its bank.
- **Crossings:** warning lamps hung in the air and faced along the track; signs sat behind their posts. Where a viaduct begins at a crossing its railing barred the road. Barriers now wait until the last wagon is 9 m past.
- **Metro:** the bright rectangle was a puddle drawn on the narrow top of a wall; puddles lie on floors only. The stair lamp hung inside the middle wall. Beside the ballast at some tunnel mouths the ground had real holes.
- **Lighthouse:** the roof had no inner side.

What HF2 changed:

- **Zip line:** the handle was drawn at the physics step and the eyes between two steps, so it shook against the view. Pulley, handle, hands and eyes now use the same moment. Both hands reach up, close round the bar and stay on it when the rider looks about; the body swings gently with speed and brake (none with camera shake off or reduced motion).
- **Trains:** E lets go of the lever wherever the driver looks and the train runs on by its power. It brakes before anything on the track, and 14 s after nobody is aboard it stops by itself. Saves still load standing. The driver steps to the desk instead of jumping there.
- **Points:** A sets the left and D the right branch, seen in the direction of travel. The panel names both and the distance; points under a train are locked.
- **Speed:** a fourth step ahead. Curves and points still limit it, so it matters on long straight track. The heavy engine pulls most and needs the longest way to stop. The dial goes to 90 km/h.
- **Wheels:** the rattle that only played faster is gone. Every axle strikes the joints at its real speed, with its own strokes on points and bridges; the rolling differs on ground, bridge and in tunnels.

What HF3 changed:

- **Paths:** they stood in the data, but since the transport land was added nothing drew them. They are laid out anew by the slope of the ground and join every zone on land, the terminal, the metro, the lighthouse, petrol station, substation and pier. Steep parts have timber steps, six finger posts stand where ways part. A test proves that they form one net and cross no open rails and no water; `development-ways-qa.mjs` walks all of them both ways (72 walks, 4,082 m).
- **Fewer draws:** 247 pieces and boards of the test yards are drawn as a few shapes with one sheet for all boards; samples whose material can be switched stay on their own. From the hub 814 → 632 draws, the picture stays the same.
- **Work for nothing:** batches of roads and buildings worked out their shader again at every draw (a missing field in three.js 0.180); hidden and still objects had their place worked out in every frame.
- **Long frames:** shapes are measured ahead instead of at the first look of an animal, and the shaders of the trains are made ready before a train is first seen.

Measured on the M5, High, 1280 × 720, no frame limit, with `route-performance-qa.mjs`, two runs of each build in the order old, new, new, old:

| Scene | Before | After |
| --- | --- | --- |
| Flight across the island, mean FPS | 142.2 / 141.9 | 145.8 / 161.9 |
| Flight, 1% low FPS | 38.4 / 50.5 | 68.5 / 78.9 |
| Flight, p95 / p99 ms | 9.4, 9.3 / 11.2, 10.4 | 10.4, 8.9 / 12.5, 10.6 |
| Flight, longest frame | 104.3 / 62.0 ms | 26.1 / 26.2 ms |
| Flight, GPU p50 | 8.61 / 8.03 ms | 7.97 / 7.12 ms |
| Train, mean FPS | 151.1 / 149.0 | 142.5 / 163.4 |
| Train, 1% low FPS | 85.8 / 84.0 | 70.5 / 87.8 |

Standing at the hub, both states in turns within one page (medians of six): 159.5 → 166.2 FPS, 1% low 122.3 → 110.6, GPU p50 8.66 → 8.22 ms, GPU p95 11.11 → 10.49 ms. So the long frames of the flight are clearly better, the mean only a little, and for the ride and the calm view the 1% low shows no gain. The M5 waits for its GPU here; what fewer draws bring on the RTX 5060 is not measured.

Budgets on the ordinary island: GPU p50 9.39, p95 10.98 ms, 525 draws, 2,587,289 triangles, all within limits. **Menu start 6,805 ms, over the limit of 5,500 ms.** Compared in turns the same hour, the build before HF1 needed 5,646 to 5,807 ms and this one 5,462 to 5,986 ms, so HF3 did not cause it; later runs of one build spread from 5.8 to 7.1 s. It stays open and has to be met before the final candidate.

`train-qa.mjs free` failed once out of seven runs; the message of that run was not kept and the other six passed 12/12. Watch it.

Checks: `train-qa.mjs ride|free|save|couple|freight`, `camp-extras-qa.mjs zip`. Checks of HF1: `closed-qa.mjs` (also `ISLAND=1`), `road-joints-qa.mjs`, `power-places-qa.mjs`, `rivers-qa.mjs`, `water-levels-qa.mjs`, `transport-qa.mjs`.

What SN brings:

- **Weather:** some spells of rain and fog are cold ones (their known order does not change). Clouds come first, faster in wind, then a few flakes, then more; at the end the flakes thin out before the sky opens. A usual spell snows in the mountains and the north and rains in the south; the hardest one reaches the lowland. Coldest places keep snow all year.
- **Cover:** kept for 16 bands of temperature and stored in the save; old saves load as before. About 3.5 minutes of heavy snowfall turn everything white, it melts more slowly. Warm rain takes it faster.
- **Surfaces:** one common piece of shader for every lit material: ground, rocks, roads, bridges, rails, roofs, trees, bushes, stations, things and buildings. Flat parts first and in patches, steep ones late, walls never; roads and paths last. Nothing lies in rooms, under roofs or bridges: a picture of the roofs from above, 256 m wide, is drawn again only when the player has moved on, something was built or 25 s have passed. No geometry is added.
- **Flakes:** 1,400 to 14,000 points by quality, drawn at once, none under a roof.
- **Play:** colder, view a little shorter, footsteps in snow, less power from the sun. Vehicles, buildings and water behave as before; water does not freeze.
- **Sample:** zone W of the Development Island, a hut between road and rails. The panel group Snowfall jumps to: clouds, light, heavy, everything white, melting, normal weather. Console: `weather snow`.
- Found on the way: the huts of the building yard (zone F) had their roof lying on the floor; now it is on top.

Measured on the M5, High, 1280 × 720, three states in turns within one page (medians of three): seed 13: 257.6 FPS without snow, 260.8 lying, 263.6 falling; Development Island 173.8, 171.3, 178.6. Budgets on the ordinary island: GPU p50 9.40, p95 11.41 ms, 524 draws, 2,587,153 triangles within limits; menu start 6,975 ms, still over its limit (open since HF3). Not measured on the RTX 5060.

Corrected with the final pictures: lasting snow began below the white mountains, so hilltops and crowns in cool places stayed white in clear weather. It now lies in the mountains only, and snow on the hills under them melts within the hour.

Limits: snow lies as a white layer without depth, no tracks stay in it; the lower side of some round crowns stays green; distant mountains on the horizon do not change.

Check: `snowfall-qa.mjs` (7 checks), `snow.test.ts`.

What the first Full Release QA of the candidate found ([run on `4d5f6966`](https://github.com/rsvora-bit/Tideland/actions/runs/51901899375), not passed): no fault of the game, but checks that had not followed approved changes.

- Expected numbers of the time before the ocean package: world revision 12 (now 13), four places for clothing (now five, the back carries the tank), 20 zones on the panel map (now 24 with road, sea, laboratory and snow).
- Two checks measured while the game was still preparing things in the background, which takes minutes on the slow machine of the CI: pieces of the sea bed, and textures of trains and laboratories. They now wait until that is done; their limits are unchanged. The second run ([on `406c9df5`](https://github.com/rsvora-bit/Tideland/actions/runs/51905396197), not passed) showed that the wait for the sea bed was too short, so it is now finished at once, and that 30 s are not enough for a state to appear when one frame takes 5 to 12 s; such waits of the island script are now 180 s. Why the island became slow there: its land grew from 512 m to 1024 m for the railway, metro and roads (`c45c5f71`), so a view from its old part holds 29 pieces of ground instead of 10. The software renderer (SwiftShader on the M5, 336 × 189, one view) takes 1,790 ms instead of 627 ms for a frame, all of it in the ground; the Metal renderer takes 34.9 ms instead of 33.3 ms at 3840 × 2160 in the same view. Four job time limits were raised for that reason; no performance budget was changed. The third run, on `d47fba405161554d045119267408f9ab0b6471b0`, passed: [32 of 32 jobs, none skipped](https://github.com/rsvora-bit/Tideland/actions/runs/51919980499).
- Two checks that the CI does not run (`test:world`, `test:world-art`) still expected one trail for each place; roads are shared since the transport network, and all eight main places lie on one. A saved world of seed 731942 came back identical (spawn, places, roads, every resource), and a generation 4 save loads without an error.
- Closed: `test:world-art` stopped at the grass count, 72,480 of 75,000. Cause: the roads of revision 12 take the places. The check now counts the tufts as if no road were there (83,623), and the whole script passes.

## Průběžný přehled pro Romana

Aktualizováno 2026-12-26. Vše níže je jen ve vývojové větvi a nový svět se silnicemi, železnicí, metrem a hlubokým mořem dostane každá nová hra. Staré savy si nechávají svůj ostrov.

| Stav | Úkoly |
| --- | --- |
| ✅ Hotovo | X1 voda · X2, X3 silnice a mosty · X4 železnice a metro · X5 jeskyně · X6 rybaření · X7 sběr · X8 maják, benzinka, rozvodna a letadlo se zásobami · X9 víka beden, páčidlo, dalekohled, výroba z truhel, vodní kolo, ohniště ze sudu, trosky v moři a lanovka · X11 atmosféra metra · X12b/X13b průzkum podzemí ve Fly Mode · přepnutí nových her na svět s metrem · X15 díry ve stěnách a terénu · X20 řeky nad terénem · X21 modely čtyř vlaků a sedmi vagonů · X22 (a X16) výhled z kabiny a pracovní přístroje · X23 spojování, hmotnost a uložení souprav · X24 skutečný náklad a nákladový terminál u silnice · X17 stanice a parkoviště · X18 dvojkolejné úseky · X12 mapa: povrch, podzemí, stanice a vlaky · X10 sníh, rákosí, lampy, vítr, stíny, sklo, předměty v trávě a dohled v lese · X13 Development Island s tratí, metrem, řekou a silnicemi · X25 a X19 motory a houkačky ze skutečných nahrávek, světla na kolejích |
| ✅ Hotovo (oceán) | O-B mořské dno a život · O-C laboratoře · O-D potápění · O-E lodě a ponorka · O-F kolo, slaná voda a mořská část Development Islandu · O-G savy, výkon a nové moře v každé nové hře · O-H (X14) obrázky, README, web a návod k hraní · pěna v bouři · paprsky slunce pod hladinou |
| ✅ Hotovo (hotfix) | HF1 voda, maják, mosty, přejezdy a metro · HF2 lanovka s rukama na hrazdě, vlak jede dál bez řidiče a sám bezpečně zastaví, výhybky klávesami A/D, čtvrtý rychlostní stupeň, nový zvuk kol · HF3 pěšiny, schody a rozcestníky mezi všemi zónami Development Islandu, méně záseků při průletu |
| ✅ Hotovo (sněžení) | SN postupné sněžení, hromadění, tání a ukládání do savu; vzorek na Development Islandu v zóně W s tlačítky v panelu |
| ✅ Hotovo (benchmarky) | BM sedmnáct nových scén s náhledy ze hry, velký test s 31 scénami a vlastní výběr klepnutím na náhledy; rychlý a filmový test beze změny |
| ✅ Hotovo (závěr) | FI obrázky, README, web, návod k hraní a závěrečná kontrola |
| ✅ Hotovo (hotfix A a výkon) | A HUD · B díry v metru · C mořské dno · D ryby · E výkon ([měření](reports/PERFORMANCE-HOTFIX.md)) · F kontrola hlavního ostrova ([nálezy](reports/ISLAND-CHECK.md)) · body z kontroly Gemini: demolice, palivo z tuku, katalog a testy, `test:world-art`, pozdní shadery, obaly skal · [návrh v0.21](../v0.21-PROPOSAL.md) |
| ✅ Hotovo (předměty) | porovnáno všech 123 předmětů s popisy od Romana: 98 sedělo, 25 má nový model a ikonu, lampa a revolver novou ikonu · [40 nových předmětů v návrhu v0.21](../v0.21-ITEMS.md) |
| ✅ Hotovo (RTX 5060) | 2026-12-26: Quick 128.65 / 64.64, Cinematic 129.66 / 95.31, Grand 129.18 / 85.03 FPS (průměr / 1% low), Ultra/Vibrant, 2560 × 1305, seed 731942, VSync zapnutý; [report a omezení](reports/WINDOWS-RTX-5060-FINAL-QA.md) |
| 🟡 Právě se dělá | Full Release QA #504 má jeden nevyřešený timeout v materiálovém shardu 3/6; jeho cílený rerun nedokončil výsledek a není považován za úspěšný |
| ⏳ Zbývá | diagnostikovat/reprodukovat Playwright timeout shardu 3/6 a headless wetness timeout z #501 · ověřit migraci osobních starých savů z kopií · výslovné schválení vydání |
| 🧪 Testy | Quick CI #500 na herním SHA `f15b375d` úspěšné; #501 cancelled s dílčím wetness timeoutem; #502 dokončeno; #503 dokončeno s Tech Tree QA failure a historickými kontrolami skipped; Full Release QA #504: všechny ostatní kontroly včetně archivní kompatibility a Tech Tree 49 assertions passed, shard 3/6 timeout, cílený rerun zůstal bez výsledku; lokální build prošel; `stations-v20.test.ts` 11/11 a izolovaný BatteryBank save/load 1/1 passed; [Windows QA report](reports/WINDOWS-RTX-5060-FINAL-QA.md) |
| ⚠️ Čeká na Romana | schválit [25 předělaných předmětů](GALLERY.md) a rozhodnout body u 40 nových; zahrát metro, rybaření, sběr a jízdu v nové kabině; poslechnout zvuky metra, motorů a houkačky; projet se na kole a lodích, potopit se do laboratoře; schválit 16 obrázků v README a na webu a pěnu v bouři; podívat se na opravy HF1; svézt se lanovkou a vlakem a poslechnout zvuk kol (HF2); projít cesty Development Islandu a říct, jak běží na RTX 5060 (HF3); projít si sněžení v zóně W (SN). Práce na to nečeká. |

Neověřeno: doba snímku na nové trati a poslech zvuků člověkem.

## Antigravity

Details in [HANDOFF-ANTIGRAVITY.md](HANDOFF-ANTIGRAVITY.md).

| WP | Content | After |
| --- | --- | --- |
| A01 | G2 savings: one post pass, dense forest | release of v0.19 |
| A02 | G1 sky reflection for materials | A01 measured |
| A03 | G4, G5 water and weather | A01 |
| A04 | G3, G6, G7 light in houses, smoke, plants | A02, W07 |
| A05 | L8 river and lake on the Development Island and on new islands: done | A03 |
| A06 | look at every batch of Codex in the game, day, night and rain | X02 and later |

## Left from earlier plans, with a place now

| Point | Goes to |
| --- | --- |
| Frame counter under the compass at 1280 px | G10, W15 |
| Sky drawn before the ground | G11, A01 |
| Survivor creeps on a slope | G12, W07 |
| Black metal without sky reflection | G1, A02 |
| Unused old art in the download | W16, after checking archives and fallbacks |
| Main script of 4.1 MB in one file | W16, P2 |
| QA-only V4 sets: desert, deadwood, ground details | G7, A04 |
| Moss as dark ovals on snow in old saves; blocky reeds up close | G7, P2 |
| Frame times of Windows RTX 5060 | measured 2026-12-26; [RAF results and limits](reports/WINDOWS-RTX-5060-FINAL-QA.md) |
| Tasks from the notes in the places | later version |
| Salt water, boats, life in the sea | stage 9 below |
| Farming, illness | later version |

## After the main scope: quality pass

**State: done on 2026-12-25** ([report](reports/QUALITY-PASS.md)). Asked for by Roman the same day. Some lines of the main scope were still open and stay listed in [Areas](AREAS.md).

1. Look at every new model and icon in the game itself.
2. Repair weak materials, unnatural proportions, plain silhouettes and bad lighting.
3. Check models in the inventory, in the hand, on the ground and when placed.
4. Play crafting from a new world to the highest level: every material can be found, every station works.
5. Test loot, collisions, saving and loading.
6. Go through the Development Island and add missing samples.
7. Gallery before and after, contact sheet of all new icons.
8. Regression tests and performance.
9. Write down the results and push to the v0.20 branch.

Ideas from the pass:

| Priority | Idea |
| --- | --- |
| P1 | More reserve for the menu start: 5.21 and 5.36 s of 5.5 s on the M5 (2026-12-26). Done so far: hands load beside the island, shader links start early, torch shaders are made behind the menu, cheaper road and grass tests. Rock hulls: outlines are kept, 13 to 15 ms saved; the rest is Rapier building the hulls |
| done | `late-shaders-qa`: no shader is linked after the start any more; the start waits for boats, bicycles and the queue |
| P1 | Frame times on the RTX 5060, v0.19.0 and v0.20 |
| P2 | Clearer glass when seen from above: built for lying panes only, upright lamp glass unchanged; still to be seen in game |
| P3 | A sample of the wall lamp on a wall in the gallery |

Further ideas go into this backlog by priority. No large new system without approval; no multiplayer; no release of v0.20; `main` and release tags stay as they are.
