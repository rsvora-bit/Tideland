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
- `map-rail-qa`: "the key lists every station" (10 checks before it pass). Corrected on 2026-12-28: it passes, 17 of 17.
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

## Candidate: menu before the island and world entry (M5, 2026-12-27)

The owner approved a menu that does not wait for the island. The menu shows its picture as soon as the interface is there; the island is made behind it, its progress stands in the corner, and nothing that opens a world works before it is whole (`early-menu-qa.mjs`, 10/10). Settings chosen meanwhile are saved at once and reach the world when it is ready.

**Production build, first visit,** 20 Mbit and 40 ms (`cold-start-qa.mjs`, one visit each):

| | Stage P | Now |
| --- | --- | --- |
| Menu can be used | 35.8 s | **1.2 s** |
| World can be entered | 35.9 s | 37.7 s |
| After an update: menu / world | 4.7 / 4.7 s | 1.5 / 5.1 s |

The world is ready about two seconds later on a slow line, because the files of the laboratories and vehicles (8 MB) now come before it is offered and not after.

**World entry.** 300 of its 500 ms were a wait for laboratories and vehicles that were begun only when the menu was there, 180 ms were shaders and shadows left over. Both are now finished behind the menu, a little in a frame. If settings change the shaders in between, the start finishes them again. Picture quality and limits are unchanged.

**Budget scene, High,** five runs of two builds: menu 566 to 652 ms (limit 5,500), world entry **100 to 137 ms** (limit 350), GPU p50 10.7 to 11.3 ms, p95 12.2 to 12.8 ms, 1% low 123 to 132. **All checks pass for the first time.** What the numbers mean has changed with the design: the menu used to be measured together with the island. The time until the world can be entered is kept as `worldReadyMs`: 5.7 to 6.6 s. Before, menu and entry together took 5.9 to 6.5 s, so a player who clicks at once waits about as long as before.

While the island is made, the page stands still at times: the longest pause in `early-menu-qa` was 0.8 to 1.4 s (the shape of the island is worked out in one piece). The moving picture runs on its own thread and goes on. Since the final polish the longest pause is 0.27 to 0.36 s, see the end of this file.

**Points of the audit:** a pack lost on a rig stays on its deck, also after saving (`large-rig-qa.mjs`, part `death`, 7/7), the same in a laboratory; armoured floors sound like metal; shadows are prepared behind the menu.

## Stage P: files, loading, old saves and measurements (M5, 2026-12-27)

**Files.** Three.js (616 kB) and Rapier (2,235 kB) are files of their own beside the game (2,801 kB; it was one file of 5,654 kB). The interface with the map, the hands and the showcases had files of their own before. Only libraries are named in `vite.config.ts`, so the modules of the game run in the order they did.

**Cold start** of the production build, `scripts/qa/rendering/cold-start-qa.mjs`, a line of 20 Mbit and 40 ms, three visits of each build:

| | One file | Split |
| --- | --- | --- |
| First visit to the menu | 35.7, 35.8, 35.7 s | 35.7, 35.7, 35.7 s |
| Visit after an update of the game | 4.9, 5.0, 4.9 s | 4.6, 4.6, 4.4 s |
| Fetched after an update | 1.9 MB | 0.9 MB |

**The split does not make the first visit faster.** The code is 2 MB of 73 MB; the rest are models and textures of the island behind the menu, and they fill the line. A faster first visit needs a menu that does not wait for the island, or fewer files before it: a decision about the look of the menu, for the owner. The server of the test lets a browser keep files for good; a real host may not. `coast.webp` answers 200 and is used, nothing answers 404, a new world opens in the production build.

**Old saves.** Worlds made and saved by QA builds of the tags v0.19.0 and v0.20.0 open in this build with the same seed, inventory, structures, stations, train, place and health, and save again (`old-save-qa.mjs`, seed 731942, 9/9 each). The owner's own old save was not tried.

**Budget scene, High,** two runs: GPU p50 10.8 / 11.1 ms, p95 12.5 / 12.3 ms, 453 draw calls, 2.37 M triangles, scene textures 25.7 MiB (an estimate, video memory cannot be read in a browser), 187 / 184 FPS, 1% low 128 / 125. Menu 5,312 / **5,857 ms** (limit 5,500), world entry **591 / 600 ms** (limit 350). **The budget as a whole does not pass**; the limits stay.

**On the move,** Development Island, High, `route-performance-qa.mjs`, run in the order v0.20, v0.21, v0.21, v0.20 (FPS / 1% low / p95 / p99 of a frame in ms):

| Scene | v0.20 | v0.21 |
| --- | --- | --- |
| Calm | 161, 124 / 114, 73 / 7.6, 11.0 / 8.4, 13.2 | 127, 123 / 81, 75 / 10.2, 10.8 / 11.6, 12.4 |
| Terminal | 168, 135 / 115, 84 / 7.5, 9.7 / 8.3, 11.2 | 140, 132 / 89, 81 / 9.2, 10.0 / 10.8, 11.6 |
| Train | 182, 165 / 119, 106 / 7.0, 7.8 / 8.1, 9.0 | 157, 154 / 101, 97 / 8.1, 8.6 / 9.3, 9.8 |
| Flight | 158, 148 / 76, 71 / 9.1, 10.4 / 10.8, 12.3 | 139, 141 / 62, 65 / 11.1, 10.7 / 13.2, 13.4 |

The first run had a cool computer, so the two runs of v0.20 differ more than the versions do. The train and the flight are slower in v0.21 than in either run of v0.20: about 5 to 16% fewer frames a second. No frame took more than 33 ms.

`late-shaders-qa` 5/5. Release timeline: its entry of v0.20.0 agrees with git (89 commits, +36,302 / −1,332); v0.21 is not released and has no entry.

## Stage Q: ocean overhaul (M5, High, 2026-12-27)
1280 × 720 without the limit of the screen, `ocean-overhaul-look.mjs` PART=cost, the build before stage Q and the one after it straight after each other on a warm computer; one pair of runs:

| View | Draw calls | Triangles | GPU p50 ms | GPU p95 ms | Frame p95 ms |
| --- | --- | --- | --- | --- | --- |
| Small rig from a boat | 77 → 88 | 334 → 368 k | 5.1 → 5.8 | 7.4 → 8.8 | 6.6 → 7.1 |
| Large rig from a boat | 74 → 83 | 383 → 442 k | 5.1 → 6.1 | 7.3 → 9.6 | 6.8 → 7.4 |
| Large rig, first deck | 176 → 188 | 607 → 714 k | 6.1 → 8.7 | 8.5 → 11.2 | 8.1 → 10.1 |
| Laboratory, pool | 163 → 171 | 614 → 657 k | 5.7 → 6.6 | 8.2 → 9.2 | 6.7 → 8.9 |

The new look costs graphics time, most of all on the decks of the large rig. The timer moves with the heat of the computer: five runs after the change gave GPU p95 of 9.2 to 12.2 ms on that deck. Material textures 24.7 → 26.0 MiB, in the laboratory 27.0 → 28.3; geometry 189.8 → 206.2 MB. These are estimates of what the game holds, video memory cannot be read in a browser. No dynamic light was added: tubes, beacons and ports are emissive, the lamps of the rooms stay baked.

Budget scene: **passes**, no limit was changed (GPU p50 11.1 ms, p95 12.2 ms, 452 draw calls, 2.37 M triangles, menu 645 ms, world entry 138 ms).

In the game: `late-shaders` 5/5, `large-rig` walk 22/22 and shaft 10/10, `rig` walk 16/16, `lab` lab-0, `old-save` from v0.20.0 9/9, `sea-saves` 7/7. Pictures before and after were compared from the same 24 places. Not measured: RTX 5060.

## Stage S playtest fixes (M5, High, 2026-12-27)
Assigned by the owner after the playtest. No save format and no world revision changed: `progression.darkStations` is a new optional field.

| Point | Before | Now | Checked by |
| --- | --- | --- | --- |
| Open cab door | the guide rail of the door crossed the doorway | clear doorway in all four engines | `cab-qa` 49/49, pictures |
| Curves | straight pieces of 4 m | the rails follow a smooth curve, the cab and the view turn between steps | `railCurve.test.ts`, `train-qa ride` 13/13 |
| Tunnel mouths | gaps beside the opening, ground over the rails | slab, side walls, collar and lintel | `portal-holes-qa` on seeds 731942 and 12345: no hole, no ground over the rails |
| Water in the metro | some stairs counted as sea | stairs, passages, rooms and niches are inside | `metro-rooms.test.ts` on four islands; a walk over 82 places down to y −6.1, all dry |
| Doors of the metro | decoration | technical room, store, room under the stairs, niches in the tunnels | `playtest-s-look` PART=metro |
| View from below in flight | the whole island from below; 350 ms for the first see-through picture | only what lies below the ground; longest picture 17 ms at each change | `playtest-s-look` PART=below, `underground-flight-qa` 11/11 |
| Laboratories in the water | drawn to 95 m, lost in the haze before that | hull to 170 m, position lights to 260 m | `playtest-s-look` PART=sea |

The lag of 2 to 5 s that the owner saw did not appear on the M5 before the change either (350 ms at most); the cause, new shaders for the ground, is gone. Whether it is gone on Windows has to be seen there.

Budget scene: **passes**, no limit was changed (GPU p50 10.8 ms, p95 12.8 ms, 453 draw calls, 2.38 M triangles, textures 27.0 MiB, menu 553 ms, world entry 104 ms). Not measured: RTX 5060.

`lab-qa` for the large laboratory expects the relay card of revision 13 and passes there; from revision 14 on its store takes the red card, so that part of the script failed on new islands. Corrected since: on 2026-12-28 the script brings the red card from revision 14 on and passes for both laboratories.

In the game also: `cab` 49/49, `train` ride 13/13, `old-save` from v0.20.0 9/9, `sea-saves` 7/7, `late-shaders` 5/5, `stairs-holes` 3/3 on both seeds, `transport` 2/2, `development-ways` 1/1 (it found a bollard of the new entrance in the middle of a path; moved). Unit tests: 1,009 and 1,093 passed.

`solid-audit-qa` **fails** and did so on the build before this stage with the same three findings: two levels of the red barrel (378 of 992 and 71 of 148 points) and the wild yarrow. Corrected in the final polish.

CI of stage Q (`a2547a81`, run 52175038732) **failed**: one audio test ran over its 5 s limit on the runner. It passes here in 1.5 s and neither it nor the audio code was touched by that stage. The test was not changed then; in the final polish it was split into eight parts with the same checks.

## Stage O2 on the M5, High
One run of the budget scene after the large rig (QA build, 2026-12-27): GPU p50 10.9 ms, p95 12.0 ms, 453 draw calls, 2.37 M triangles, menu 5,428 ms: within the limits. **World entry 566 ms is over its limit of 350** (O1 had 503, one run each). The scene is the spawn; the rig itself has 68 thousand triangles before the crates of its middle decks and its frame rate was not measured without the limit of the screen.

## Stage O1 on the M5, High
One run of the budget scene after the armour and the defence (QA build, 2026-12-27): GPU p50 10.9 ms, p95 12.3 ms, 453 draw calls, 2.37 M triangles, menu 5,284 ms: within the limits. **World entry 503 ms is over its limit of 350.** The scene holds no raid. Unit tests: 1,972 passed.

## Stage N on the M5, High
One run of the budget scene after the weapons (QA build, 2026-12-27): GPU p50 8.4 ms, p95 12.0 ms, 452 draw calls, 2.37 M triangles, scene textures 23.7 MiB: within the limits. **Menu 5,745 ms (limit 5,500) and world entry 533 ms (limit 350) are over them.** Stage L had 5,363 and 508 ms. Unit tests: 1,948 passed.

## Open (earlier stages)
- Full Release QA once on the final candidate: `tideland-ci.yml`, tier `full-release`, started by the owner.
- RTX 5060: the owner.
- The looks of stages B to H and the sound of stage I wait for the owner.
- Pauses of up to about a second in the menu while the island is made.

## Stage R rigs, switches, shadow and figure (M5, High, 2026-12-28)
Assigned by the owner. The world revision stays 14. New optional field `progression.rigEdition`: only islands started from now on have it; without it the large rig stays where it was.

| Point | Now | Checked by |
| --- | --- | --- |
| Oil rigs | 171 to 180 degrees and 1,889 to 2,239 m apart on ten seeds (before 8 to 54 degrees, mostly about 400 m) | `rig-spread.test.ts` |
| Light switches | 32 on the test island; one switch, one zone, kept in `progression.darkStations` | `switches-qa` 2/2: each seen, reached, works both ways |
| Shadow of the player | the sun sees a body of 1,100 triangles; a lamp throws one soft patch from a picture of 128 points; no light and no shadow map added | `player-shadow-qa` 8/8; it compares pictures with and without the shadow |
| Figure | loaded with the first opening of the inventory (150 ms there), nothing drawn while it is shut, turned with the mouse | `survivor-figure-qa` 7/7 |
| People | scavenger, lookout and guard with two heads each, three levels of detail | `survivor-figure.test.ts`, `guards-look`, `weapons-qa` 18/18 |

**After the Windows playtest (2026-12-28):** the crosshair asked every triangle of a person with bones in each frame, all levels of detail and hidden parts included. It asks a plain box now. The light of a station also leaves the vehicles in it when its switch is off.

Laboratories have no switch: their light depends on their own fuse. The lighthouse had a switch before.

Budget scene: **passes**, no limit was changed (GPU p50 10.5 ms, p95 13.8 ms, 456 draw calls, 2.38 M triangles, textures 24.3 MiB, menu 719 ms, world entry 175 ms). Shadow of a lamp, same room on the large rig, switch on and off twice in turn: GPU p50 7.06 and 7.24 ms with it, 7.10 and 7.56 ms without; p95 9.2 and 10.4 against 9.5 and 10.7. The difference is smaller than the noise. The small picture itself is drawn outside the timed part. Not measured: RTX 5060.

In the game also: `late-shaders` 5/5, `transport` 2/2, `rig` 16/16, `large-rig` 4/4, `old-save` from v0.20.0 9/9, `inventory-desk` 15/15.
Unit tests: 1,035 and 1,101 passed. An earlier run beside other work had four over the 5 s limit; one was a new test, now split by island, the other three passed unchanged.

The WebGL warning about a texture format while a world is prepared (66 times) is older: v0.20 writes it 55 times. Solved in the final polish: 0 times.

## Final polish (2026-12-28, `f70aa776`)

No save field was added. Measured on the Apple M5, QA build.

- **Save files:** export and import as `.json`; before the first write over a save made by an older version an exact copy of it is kept in the browser and can be exported too. If the copy cannot be made, nothing is written. `save-files-qa` 8 of 8.
- **WebGL warnings at start: 78 before, 0 after** (one menu start each). Batches with one piece never uploaded their index texture, so those pieces were also not drawn.
- **Longest pause while the island is made: 0.27 s** in two runs alone, 0.36 s in one with another game running beside it (0.8 to 1.4 s before). `IslandTerrain`, the transport plan and `Environment` work in steps (`src/core/steps.ts`); a unit test compares the ground and the railway bit by bit with those made in one go.
- **Traces:** `StepMarks.ts`, one `InstancedMesh` with 96 prints and 6 puffs of breath, prints last 30 s. Rings in puddles are drawn by the ground's shader. `step-marks-qa` 5 of 5; prints, breath, rings and frost on the cab window were looked at in pictures.
- **Budget scene, High, two runs: passes,** no limit was changed: GPU p50 11.0 / 11.1 ms, p95 12.4 / 13.2 ms, 455 draw calls, 2.38 M triangles, menu 605 / 649 ms, world entry 118 / 108 ms.
- Rig patina: fine noise fades out with distance. The gain was **not** measured on its own; the budget scene does not show a rig.
- Unit tests 1,066 + 1,098. Passed: `large-rig-qa`, `rig-qa`, `train-qa`, `snowfall-qa`, `solid-audit-qa`, `early-menu-qa`, `lab-qa` (all three laboratories). Production build: no test hooks.
- CI on `f70aa776` (run 52311378222): success; its long browser jobs are skipped on this branch and do not count as passed.
- Not measured: RTX 5060, Windows. Full Release QA was not run.

## Stage T: ballistics and people who fight with their heads (2026-12-28, `d3edd3f5` and the commit of this text)

Assigned by the owner. No save field, no new light, world revision 14.

**T1.** Tracers of the player and of others, also of misses; muzzle flash as a flat picture that respects `reduceFlashes`; holes, spent cases and tracers in instanced pools; whistle of a near miss, arc on the HUD, faint edge at low health. The player's shots now stop at landmarks and solids.

**T2** in `src/combat/ai/` (`steering`, `cover`, `flanking`, `tactics`); `wildlife.ts` only calls it.

- Rays from both shoulders find the way round things; people do not stand in one another.
- Between bursts of two or three shots, or below 55 % of health, they look for cover the player cannot see behind, and lean out of it. Once in a fight they bandage 25 to 35 health in 2.6 s; a hit stops it.
- One holds the angle, others go round to the last known place of the player; on a deck only over its floor.
- 0.6 s of aim, seen and heard, before each shot. Damage and the pace of the weapons are as before.
- Behind something low they aim at the head; with something in the way they step aside for at most 2.4 s.

Found and fixed on the way: a shot could stop at a level of detail that was not drawn; people of the island saw through the walls of landmarks; three of 30 looked at on six islands had been put inside or shut in by a landmark (they now stand beside it); the noise of the player's shots blinded guards who saw the player, so they ran up to the player without shooting.

**Checked** (Chromium 153 from Playwright, Apple M5): `weapons-qa` 18, `rig-qa` walk 16 and guards 4, `large-rig-qa` walk 22, `base-defence-qa` 14, `wildlife-los-qa` 4, `ranged-qa` 8 on five islands, `firearm-qa` 11, `scavenger-qa` 24 on ten fixed islands. Unit tests 1,090 + 1,110. Fights on both rigs: 311 and 326 samples, nobody left the floor.

**M5, High.** Spawn, the budget scene, last three runs: GPU p95 12.9, 12.9 and 11.2 ms, menu 594 to 914 ms, world entry 136 to 191 ms; one earlier run gave 14.65 ms, over the limit, right after other tests, and was repeated alone. Deck of the large rig with seven guards near and 96 own shots, 1280 x 720: GPU p95 14.0, 11.5 and 10.7 ms. WebGL warnings: 0; one message of a library about its initialization stays.

**The tests were changed** in their setup, not in what they assert: `scavenger-qa`, `firearm-qa` and `ranged-qa` start on a random island and stood at a fixed place, sometimes behind a beam. They now choose a clear lane, and the partners of the watched person keep out. `ranged-qa` stands 2.5 m away instead of 4 m, because at 4 m he can step out of the arrow's way. One `firearm-qa` run failed at the headshot after this change and was not explained; 24 repeats of that step passed.

**Limits.** The vault deck has little to hide behind, so there they mostly spread out. RTX 5060 and Windows were not measured. Full Release QA was not run. The installed Chrome 159 closed itself after about 30 s under the tests, hence the other browser; numbers from before were taken with Chrome.

## Release preparation

The candidate remains unreleased. The latest documentation commit `9b9f3ba1` had a failing Quick CI release-metadata check because the README source-version line was missing. The release preparation restores the v0.20.0 source-version line. Confirm the new CI result before release.

Windows RTX 5060, D3D11 grate visibility, train outside the metro, the owner's own old save and Full Release QA remain pending. See the [release checklist](RELEASE-CHECKLIST.md).
