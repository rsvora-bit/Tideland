# v0.21: integration check (stage J)

Date 2026-12-27, Apple M5 (Metal), on the code of the commit that adds this page. Every number comes from a run of that day. "v0.20" is a QA build of the tag `v0.20.0`. Nothing here is a measurement of an RTX 5060. The Full Release QA has not run yet.

## Defects of v0.21 found and repaired
- Driving a train in a small window: the bars lay over the compass and the driving panel (10 overlaps, v0.20 had none). Now 0 overlaps in 336 layouts.
- FPS counter touching the compass in a 1024 px window (1 overlap). Repaired.
- Tech tree: the zoom buttons covered a research box, so it could not be clicked. They have a strip of their own now.

## Old saves
`old-save-qa.mjs` makes a world in v0.20.0, saves it and continues it here: seed, bag, buildings, stations, train, place and health are the same, there is no ice at the start, and ice is kept by the next save. The owner's own old save is not verified.

## Regression in the browser
Passed: interface20, inventory-desk, hud-layout, station-switch, recipe-list, tech-tree, tech-tree-overview, survival, survival-v21, containers-cooking, power-network, death-respawn, weather-water, whole-chain (96 recipes, 15 researches), camp-extras, fishing, drinking-water, cab, rig, craft, lab, transport, bike, caves, stairs-holes, road-joints, sea-saves, save-growth, testing-mode, snowfall, critters, air-drop, startup-flow, late-shaders (5/5). On the ordinary production build: arrival (10/10) and no QA bridge. Unit tests: 1,889 passed.

Not passed, the same in v0.20:
- `map-rail-qa`: "the key lists every station" (10 checks before it pass).
- `living-nature-qa`: no robin perches within the wait of the test. Robins are in the wood (8 counted).

Scripts brought up to date, no limit was changed: `testing-mode` counts 15 researches (the electric furnace came with v0.21); `lab` takes away the card of the laboratory before, because cards wear out now and stay; `rig` waits until the player stands still; `whole-chain` does not put a fish trap and a water wheel on dry land (camp-extras builds the wheel in a river); `survival` clicks on a free part of the map. `lab` and some unit tests fail by time when other work runs beside them.

## Performance on the M5, High
Budget scene of CP02, 1280×720, 720 frames, two runs each in the order v0.20, v0.21, v0.21, v0.20:

| | Limit | v0.20 | v0.21 |
| --- | --- | --- | --- |
| GPU p50 | 11.5 ms | 10.9 / 11.2 | 9.1 / 9.6 |
| GPU p95 | 14.5 ms | 13.0 / 13.3 | 11.2 / 11.6 |
| Draw calls | 550 | 453 / 452 | 453 / 452 |
| Triangles | 2.6 M | 2.37 M | 2.37 M |
| Scene textures | 32 MiB | 22.7 MiB | 23.7 MiB |
| Menu ready | 5,500 ms | **6,161 / 7,314** | **6,476 / 6,768** |
| World entry | 350 ms | **445 / 536** | **578 / 588** |

**The budget as a whole does not pass, in either version: the menu and the world entry are over their limits.** The limits stay. The lower GPU times are not claimed as an improvement: two runs cannot tell it from heat.

A slow turn at 1600×900 (`release-cost.mjs`, one run of each build, two rounds):

| Place | v0.20 FPS / 1% low / p95 | v0.21 FPS / 1% low / p95 |
| --- | --- | --- |
| Spawn | 108, 89 / 69, 43 / 12.5, 17.4 ms | 88, 93 / 45, 51 / 15.5, 14.2 ms |
| Road | 114, 102 / 73, 55 / 12.1, 13.8 ms | 98, 98 / 63, 64 / 14.0, 14.0 ms |
| Station | 103, 100 / 29, 37 / 14.9, 15.4 ms | 104, 102 / 32, 43 / 16.1, 14.8 ms |
| Metro | 92, 97 / 36, 38 / 19.6, 18.0 ms | 90, 91 / 40, 45 / 16.7, 16.1 ms |

The road is somewhat slower (98 against 102 to 114 FPS). Heap 514 MB against 459 MB, read once each. Menu and a new world, four runs each: menu 6.6 s against 6.5 s, new world 7.5 s against 6.8 s.

## Stage O2 on the M5, High
One run of the budget scene after the large rig (QA build, 2026-12-27): GPU p50 10.9 ms, p95 12.0 ms, 453 draw calls, 2.37 M triangles, menu 5,428 ms: within the limits. **World entry 566 ms is over its limit of 350** (O1 had 503, one run each). The scene is the spawn; the rig itself has 68 thousand triangles before the crates of its middle decks and its frame rate was not measured without the limit of the screen.

## Stage O1 on the M5, High
One run of the budget scene after the armour and the defence (QA build, 2026-12-27): GPU p50 10.9 ms, p95 12.3 ms, 453 draw calls, 2.37 M triangles, menu 5,284 ms: within the limits. **World entry 503 ms is over its limit of 350.** The scene holds no raid. Unit tests: 1,972 passed.

## Stage N on the M5, High
One run of the budget scene after the weapons (QA build, 2026-12-27): GPU p50 8.4 ms, p95 12.0 ms, 452 draw calls, 2.37 M triangles, scene textures 23.7 MiB: within the limits. **Menu 5,745 ms (limit 5,500) and world entry 533 ms (limit 350) are over them.** Stage L had 5,363 and 508 ms. Unit tests: 1,948 passed.

## Open
- Full Release QA once on the final candidate: `tideland-ci.yml`, tier `full-release`, started by the owner.
- RTX 5060: the owner.
- The looks of stages B to H and the sound of stage I wait for the owner.
- Loading: menu and world entry over the budget since v0.20.
