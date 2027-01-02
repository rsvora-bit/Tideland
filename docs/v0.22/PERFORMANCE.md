# Performance of v0.22

## What was slow

The graphics card needs about 4 ms for a frame; the processor needed 9 to 11 ms. So the processor was profiled first (Chrome CPU profiler, beach and Outpost):

| Cost per frame before | Cause |
| --- | --- |
| 2.3 to 2.7 ms | `world.step()` of Rapier went through every solid of the island 60 times a second, though all of them are fixed and only the player moved |
| about 0.8 ms | 586 invisible trunks for aiming and 392 empty containers were part of the drawn scene and were walked through three times a frame |
| 2.0 to 2.8 ms | the draw calls themselves |

## What was changed

1. **The physics engine rests** (`PhysicsWorld.resting`). A step is left out while no solid was added, removed or moved and no loose item is in motion. The player is walked by the same character controller as before; only the full step is spared. A test walks two worlds side by side, one resting and one not: same path within 2 mm.
2. **Boats swaying further than 60 m away** keep their solid where it was until the player comes near. Before, one rocking boat kept the engine awake all the time.
3. **Shapes only for aiming** live outside the drawn scene; rays still meet them.
4. **Shaders of train goods** are made ahead. They used to be made when a wagon was first loaded.

Already there before phase 2 and checked in the profile: culling by cells and bounds, instances for plants, crates and station parts, three or four levels of detail for models, animals animated in fewer steps far away, objects under about two pixels left out, matrices only for what moved. The large wrecks are not drawn beyond 130 m. Nothing in the settings, textures, shadows or models was lowered: **draw calls and triangles are the same before and after.** Turning the camera stops no part of the game.

## Before and after

Before: commit `8b0dc80d` (all features of phase 2). After: the same with the changes above. RTX 5060, Windows 11, Chrome 159 **headless**, ANGLE Direct3D 11, VSync off in the game and in the browser, seed 731942, High, 1280 × 720. Two runs of each, 4 s a place, one after the other on an otherwise idle computer; the table shows the mean. GPU is the hardware timer, CPU the time of the game's own frame callback.

| Place | FPS | 1% low | Frame p95 ms | Longest ms | CPU ms | GPU p95 ms | Draw calls | Triangles M |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| spawn | 103 → 138 | 54 → 82 | 13,1 → 9,4 | 23 → 15 | 9,2 → 6,7 | 4,0 → 4,3 | 433 → 433 | 2,42 → 2,42 |
| forest | 94 → 112 | 69 → 73 | 13,2 → 11,6 | 15 → 15 | 10,0 → 8,3 | 4,5 → 4,4 | 533 → 533 | 1,96 → 1,96 |
| outpost | 92 → 117 | 55 → 79 | 13,4 → 10,7 | 32 → 13 | 10,3 → 7,9 | 4,6 → 5,8 | 532 → 531 | 2,60 → 2,60 |
| harbor | 121 → 150 | 83 → 91 | 10,6 → 8,7 | 13 → 12 | 7,6 → 6,0 | 3,3 → 3,7 | 232 → 232 | 0,70 → 0,70 |
| harbor-pier | 100 → 125 | 32 → 34 | 12,8 → 9,8 | 78 → 105 | 9,3 → 7,3 | 3,8 → 3,6 | 417 → 417 | 1,34 → 1,34 |
| spawn-turn | 96 → 132 | 48 → 85 | 16,1 → 10,5 | 26 → 12 | 9,7 → 6,7 | 4,8 → 4,2 | 359 → 357 | 1,64 → 1,62 |
| forest-turn | 86 → 86 | 34 → 41 | 15,8 → 23,1 | 35 → 32 | 10,7 → 10,9 | 5,2 → 10,7 | 546 → 545 | 2,32 → 2,30 |
| outpost-night | 89 → 117 | 38 → 69 | 15,2 → 10,5 | 35 → 15 | 10,7 → 8,0 | 5,1 → 5,0 | 533 → 532 | 2,59 → 2,59 |
| large-rig | 117 → 157 | 59 → 100 | 12,0 → 7,8 | 19 → 12 | 8,0 → 5,8 | 3,6 → 3,4 | 255 → 255 | 0,64 → 0,64 |
| ship | 106 → 136 | 77 → 102 | 12,1 → 8,9 | 14 → 10 | 8,8 → 6,6 | 3,7 → 3,6 | 359 → 359 | 1,09 → 1,09 |
| wreck | 162 → 206 | 100 → 140 | 8,4 → 6,0 | 10 → 8 | 5,5 → 4,1 | 2,1 → 2,1 | 88 → 88 | 1,03 → 1,03 |
| animals | 88 → 115 | 66 → 87 | 13,9 → 10,1 | 16 → 12 | 10,8 → 8,0 | 4,6 → 4,5 | 557 → 557 | 2,66 → 2,65 |
| storm-fire | 105 → 141 | 73 → 101 | 12,3 → 8,9 | 14 → 11 | 8,9 → 6,4 | 5,2 → 5,1 | 414 → 414 | 2,32 → 2,32 |
| balloon-60 | 67 → 78 | 27 → 46 | 24,5 → 16,1 | 40 → 33 | 14,2 → 11,9 | 4,5 → 4,1 | 474 → 475 | 2,37 → 2,37 |
| balloon-150 | 82 → 89 | 58 → 57 | 15,7 → 14,5 | 18 → 22 | 11,3 → 10,3 | 3,8 → 3,8 | 400 → 400 | 2,00 → 2,00 |
| metro-1 | 90 → 96 | 68 → 63 | 13,8 → 13,1 | 15 → 21 | 10,5 → 9,8 | 4,6 → 4,6 | 560 → 560 | 1,49 → 1,49 |

The first runs of the wood scattered, so it was measured three more times each, 5 s a run, before and after in turn:

| Place | FPS before | FPS after | CPU ms before | CPU ms after |
| --- | --- | --- | --- | --- |
| forest | 90, 89, 95 | 97, 109, 110 | 10.6, 10.7, 10.1 | 9.8, 8.6, 8.6 |
| forest-turn | 86, 86, 87 | 77, 94, 96 | 10.8, 10.8, 10.6 | 12.1, 9.8, 9.6 |

So the half turn in the densest wood gained little, and one of the three runs after the change was slower than before. Its cost is choosing and drawing the trees, not the physics. This is the next place to work on.

The row of the night was measured separately: a picture showed that the first runs of it stood in daylight, so they were thrown away.

Pictures of five places (beach, wood, Outpost by day, Harbor, wreck) show the same scene before and after.

Only two runs, so differences of a few per cent mean nothing, and 1% low from four seconds is rough. The runs of the table did not write p99; 1% low is the mean of the slowest hundredth. The script writes p99 from now on.

Memory: textures and shaders are the same in every place (beach: 141 textures, 298 programs, 26 MB of scene textures by estimate); geometries on the card fell by 15 to 18, because the shapes for aiming are no longer uploaded. The memory of the card itself cannot be read in the browser.

Repeat: `scripts/qa/rendering/scene-cost-qa.mjs`; conditions and names of the places are in its head.

## Known limits

- The first visit to the pier of the Harbor has one hitch of about 0.1 s about a second after arriving. It does not come back on later visits. The profiler shows the wait inside the first `uniformMatrix4fv` of a draw, so the graphics driver finishes something of its own there; the game creates nothing new.
- The Outpost and a crowd of animals stand at 2.6 M triangles; from the tower of the Outpost it is more. The older metro still draws the surface and has 560 calls; the deep one no longer does.
- All numbers are from a browser without a window. A run in a window (`TIDELAND_QA_HEADED=1`) belongs to the playtest.

## Hotfix of 30 December, before and after

Same PC, headless Chrome, D3D11, High, 1280×720, seed 731942. Before is `a58872cf`. Single runs of a few seconds, except where a repeat is given. The full benchmark of 53 scenes follows below.

| Place | FPS before | FPS after | Slow frames |
| --- | --- | --- | --- |
| Dense wood | 105 | 127 | |
| Turning in the wood | 79 | 110 | p99 32.5 → 17.4 ms |
| Balloon at 60 m | 51 | 79, repeat 102 | p99 52 → 16 ms |
| Balloon at 150 m | 62 | 104, repeat 118 | |
| Opening the Toolbox, first time | | | world tool chest: worst 1714 → 41 ms, medical case 156 → 12, food crate 375 → 20 (31 December). Their shaders are now made during loading. To be confirmed in Roman's game |

Standing at the start, the Outpost, the wreck, the containers or the entrance of the metro is **unchanged** within the noise of alternating runs; the Harbor may be 2 to 5 % slower.

What helped: riding moved the whole physics world twice a step, now only the rider; clothes of guards are joined (37 to 24 draws a guard); invisible aim boxes are no longer updated every frame; the surface is left out deep below ground. The processor is the limit (7 to 12 ms), the graphics card needs 3 to 5 ms. GPU times come from the timer of the browser and are available on this PC.

## Full benchmark, before and after

31 December 2026, RTX 5060, headless Chrome, D3D11, High, 1920×1080, VSync off, seed 731942, 12 s a scene. Before is `a58872cf` (42 scenes), after is the code of `4f5999e3` (53 scenes, 11 of them new). Both runs are complete and valid. **One run each**, and light work (builds, GitHub commands) ran on the PC during both, so differences of about 5 % mean nothing.

- Over the 42 common scenes the average picture rate is **4 % lower** and 1% low **2 % higher** (geometric means).
- **Slower:** Harbor Yard −24 %, Harbor Pier at Night −21 %, Outpost at Night −19 %, Metal Ore −13 %, Deep Wreck −13 %, Outpost by Day −11 %. All stay above 119 FPS on average. The cause was not looked for yet; this is the next place to work on.
- **Faster:** Forest Zipline +44 % (1% low 29 → 85), Coastal Railway +13 % (1% low 46 → 88), Rain over the Wetland +11 %, Shallow Wreck +11 %.
- The lowest 1% low is 44 FPS at Metal Ore (78 before) and 48 at Metro Entrance from Afar (new scene).

| Scene | FPS before | FPS after | 1% low before | 1% low after | p95 before, ms | p95 after, ms |
| --- | --- | --- | --- | --- | --- | --- |
| Sunrise over the Water | 180 | 176 | 71 | 93 | 8.3 | 7.6 |
| Coastal Awakening | 162 | 148 | 107 | 85 | 8.0 | 8.7 |
| Coast from Above | 164 | 148 | 92 | 86 | 7.7 | 8.7 |
| Into the Wilderness | 153 | 142 | 109 | 91 | 7.8 | 8.8 |
| Felling and Mining | 145 | 140 | 51 | 49 | 8.6 | 9.0 |
| Abandoned Outpost | 153 | 145 | 101 | 85 | 7.8 | 8.3 |
| Rain over the Wetland | 129 | 143 | 58 | 88 | 11.4 | 8.3 |
| After the Rain | 158 | 153 | 98 | 101 | 7.7 | 7.8 |
| Against the Storm | 186 | 182 | 107 | 127 | 6.6 | 6.6 |
| Homestead | 150 | 144 | 106 | 97 | 8.3 | 8.3 |
| Mountain Horizon | 173 | 157 | 103 | 105 | 7.5 | 7.7 |
| Campfire Clearing | 146 | 141 | 77 | 93 | 8.2 | 8.5 |
| Sunset over the Sea | 218 | 209 | 116 | 141 | 5.9 | 6.0 |
| Fire and Torch at Night | 152 | 153 | 90 | 104 | 8.8 | 8.3 |
| Coastal Railway | 117 | 132 | 46 | 88 | 12.6 | 9.2 |
| Train Cab | 143 | 139 | 88 | 97 | 8.8 | 8.9 |
| Railway Bridge | 153 | 149 | 99 | 95 | 7.7 | 8.0 |
| Double Track Junction | 136 | 135 | 90 | 86 | 8.8 | 8.9 |
| Road Junction | 140 | 140 | 79 | 78 | 8.5 | 8.5 |
| Underground Metro | 121 | 117 | 83 | 77 | 9.7 | 10.3 |
| Night Metro | 134 | 131 | 82 | 84 | 9.3 | 9.6 |
| Forest Zipline | 89 | 128 | 29 | 85 | 18.8 | 9.7 |
| River Estuary | 198 | 186 | 109 | 117 | 7.0 | 7.0 |
| River Rapids | 128 | 125 | 79 | 83 | 9.5 | 9.4 |
| Lighthouse Coast | 148 | 149 | 103 | 102 | 7.9 | 7.9 |
| Boat Journey | 148 | 147 | 73 | 94 | 8.2 | 8.1 |
| Ocean Dive | 210 | 205 | 117 | 144 | 6.9 | 6.0 |
| Underwater Lab | 223 | 223 | 113 | 133 | 6.6 | 5.6 |
| Mountain Snowfall | 141 | 140 | 84 | 93 | 8.9 | 8.6 |
| Supply Drop | 133 | 123 | 80 | 69 | 8.8 | 10.1 |
| Stone Ore | 148 | 150 | 79 | 107 | 8.6 | 7.9 |
| Metal Ore | 145 | 126 | 78 | 44 | 9.0 | 12.0 |
| Sulfur Ore | 152 | 144 | 84 | 79 | 8.9 | 10.0 |
| High Quality Metal Ore | 144 | 132 | 74 | 69 | 9.2 | 10.2 |
| Outpost by Day | 144 | 128 | 90 | 68 | 8.9 | 10.5 |
| Outpost at Night | 153 | 124 | 101 | 69 | 8.3 | 10.6 |
| Harbor Yard | 204 | 155 | 129 | 87 | 6.6 | 8.8 |
| Harbor Pier at Night | 152 | 120 | 96 | 74 | 8.4 | 10.9 |
| Deep Wreck | 255 | 222 | 128 | 110 | 5.2 | 6.6 |
| Middle Wreck | 180 | 170 | 95 | 85 | 7.7 | 8.0 |
| Shallow Wreck | 183 | 203 | 85 | 107 | 8.0 | 7.0 |
| Harbor Containers (new) | – | 158 | – | 87 | – | 8.6 |
| Inside the Outpost (new) | – | 135 | – | 82 | – | 9.7 |
| Inside the Outpost at Night (new) | – | 137 | – | 76 | – | 9.5 |
| Storm over Burning Trees (new) | – | 110 | – | 65 | – | 11.8 |
| Animals in Dense Forest (new) | – | 116 | – | 68 | – | 10.9 |
| Trees up Close (new) | – | 112 | – | 55 | – | 11.6 |
| Metro Entrance from Afar (new) | – | 97 | – | 48 | – | 13.9 |
| Deep Harbor Station (new) | – | 163 | – | 83 | – | 8.1 |
| Deep Island Station (new) | – | 160 | – | 87 | – | 8.1 |
| Ride under the Sea (new) | – | 171 | – | 90 | – | 8.2 |
| Arrival at an Island Station (new) | – | 112 | – | 65 | – | 11.7 |
| Development Island | 174 | 161 | 97 | 74 | 7.1 | 8.7 |

## Benchmark by Roman in a window

30 December 2026, RTX 5060, 2560×1369, preset and shader style **Ultra**, VSync on, seed 731942, 29 chosen scenes of 12 s, commit `e5158c8d` (marked as built with local changes). One run. The screen shows at most 165 pictures a second, so 165 means "at the limit", and a frame that misses it waits for the next one (12.2 ms). Not comparable with the headless runs on High above. The file has no GPU times.

| Scene | FPS | 1% low | p95 ms | p99 ms | Worst ms |
| --- | --- | --- | --- | --- | --- |
| Sunrise over the Water | 162 | 80 | 6.2 | 12.1 | 18.2 |
| Mountain Horizon | 144 | 82 | 12.2 | 12.2 | 12.3 |
| Sunset over the Sea | 165 | 154 | 6.2 | 6.2 | 12.0 |
| Fire and Torch at Night | 140 | 82 | 12.2 | 12.2 | 12.3 |
| Coastal Railway | 125 | 75 | 12.2 | 12.3 | 24.2 |
| Train Cab | 129 | 81 | 12.2 | 12.3 | 12.3 |
| Railway Bridge | 141 | 82 | 12.2 | 12.2 | 12.3 |
| Double Track Junction | 124 | 79 | 12.2 | 12.3 | 18.1 |
| Road Junction | 129 | 79 | 12.2 | 12.3 | 18.1 |
| Underground Metro | 112 | 76 | 12.2 | 12.3 | 18.2 |
| Night Metro | 123 | 81 | 12.2 | 12.3 | 12.3 |
| Forest Zipline | 117 | 81 | 12.2 | 12.3 | 12.3 |
| Lighthouse Coast | 138 | 81 | 12.2 | 12.3 | 12.3 |
| Outpost by Day | 139 | 82 | 12.2 | 12.2 | 12.3 |
| Outpost at Night | 123 | 55 | 12.2 | 18.0 | 18.3 |
| Harbor Yard | 156 | 82 | 12.0 | 12.2 | 12.3 |
| Harbor Pier at Night | 124 | 79 | 12.2 | 12.3 | 18.2 |
| Deep Wreck | 165 | 161 | 6.2 | 6.2 | 6.2 |
| Middle Wreck | 165 | 161 | 6.2 | 6.2 | 6.3 |
| Shallow Wreck | 165 | 147 | 6.2 | 6.2 | 12.2 |
| Harbor Containers | 165 | 141 | 6.2 | 6.2 | 12.2 |
| Inside the Outpost | 143 | 82 | 12.1 | 12.2 | 12.3 |
| Inside the Outpost at Night | 146 | 82 | 12.1 | 12.2 | 12.3 |
| Storm over Burning Trees | 107 | 81 | 12.2 | 12.3 | 12.3 |
| Metro Entrance from Afar | 108 | 71 | 12.2 | 12.3 | 24.2 |
| Deep Harbor Station | 165 | 147 | 6.2 | 6.2 | 12.2 |
| Deep Island Station | 165 | 147 | 6.2 | 6.2 | 12.1 |
| Ride under the Sea | 165 | 130 | 6.2 | 6.2 | 12.2 |
| Arrival at an Island Station | 127 | 77 | 12.2 | 12.3 | 18.3 |

No frame of the worst lists passed 25 ms. The lowest averages are the forest fire (107), the metro entrance from afar (108) and the older metro (112); the lowest 1% low is the Outpost at night (55).

### Harbor and Outpost at night, 31 December, afternoon

The slowdown of the full benchmark was reproduced in alternating runs (`a58872cf` against the working tree) and traced with a count of draw calls by name. Causes: the way down in the yard switched on the whole older metro, 158 objects below the ground; the trains of the deep line were drawn through the ground; every part of a container door cast a shadow of its own. Average FPS / 1% low, draw calls:

| Scene | Before the hotfix | With the slowdown | Now |
| --- | --- | --- | --- |
| Harbor pier at night | 190/132, 348 | 139–148 / 65–91, 570 | 177/134, 393 |
| Harbor yard | 226/138, 169 | 187–189 / 123–126, 229 | 194/126, 223 |
| Outpost at night | 170/114, 405 | 139–141 / 85–91, 425 | 145/101, 425 |

The column Now is **one** quiet run, made before the light on the walls (one more draw call) and the bridle were added. A later repeat on the finished build is not comparable: the PC was busy, the unchanged wreck was 15 % slower too, and the browser crashed several times, with the old build as well. What is left at the Outpost and in the yard is new content: doors, windows, the houses over the stairs and more trees and roads in the picture.

Two more findings of the same day:

- **A freeze of up to 8 s after a first start.** Looking towards an oil rig made the game wait for each of about 15 shaders of the rigs (0.4 to 0.7 s each). Their meshes are now left out until the driver is done (`notReady` in `src/rendering/tooSmall.ts`). The same turn of 12 s has no frame above 60 ms now; the rigs are complete after about 18 s.
- **The half turn in the densest wood** has no frame above 18 ms in 7 s (804 frames); before, the freeze above was part of it.
- **Moving train:** 4.2 → 2.2 ms a step for a driver or a standing passenger (`trainRunForTest`, 4 × 300 steps each). Who stands needs only the floor, so every other full step is left out; a unit test compares the way with that of the full engine.

### Start of the game

Time to the menu in a fresh browser: `v0.21.0` 22 to 27 s, this branch 47 to 49 s before and 39 to 42 s after a fix of two shader loops. Second start, with shaders kept by the browser: 15 s and 24 s. The start is still slower than in v0.21; what is left is mostly compiling shaders and planning the railways.

31 December 2026, fresh browser, High, 1920×1080, time until the world is ready: `v0.21.0` 22.6 to 22.8 s, this branch in the morning 34.7 to 35.8 s, now 32.7 s. All shaders are handed to the driver before anything is drawn, the shaders of the Underwater Lab and the oil rigs follow one at a time after the menu, and planning the deep metro is faster. The menu itself is shown before that. About 10 s more than v0.21 remain; heavier shaders are the main cause. Entering the prepared island at once takes 0.95 s with a worst frame of 228 ms.

## Fast ride through the deep metro

1 January 2027, RTX 5060, browser without a window, Direct3D 11, High, 1280×720, seed 731942, limited to 60 pictures a second. The player drives a metro train for 45 s in real time (`deep-ride-v22-qa.mjs`): 566 m, at most 47 km/h because of the bends.

- All frames lie between 16.7 and 16.8 ms (p50, p95, p99 and the five longest). Geometry and solids that are built ahead did not show.
- No section was finished in a hurry on the way. `finish()` ran twice, 85 ms at most, when the test put the player into the tunnel.
- One pass over all sections costs 0.01 to 0.08 ms a frame (36 worlds).

An index of the sections and another budget for `finish()` would therefore bring nothing that can be measured, so neither was added. Not measured: a ride at the top speed of 65 km/h on a slower computer.

## Full benchmark of the candidate

1 January 2027, commit `d7684f64` (clean, production build, recorded as version 0.22.0), RTX 5060, headless Chrome, Direct3D 11, High, 1920×1080, seed 731942, 12 s a scene, frame limit of the browser off. 53 of 53 scenes valid, no errors. *Before* is `a58872cf` of 31 December, *hotfix* the run of the same day before the work on the Harbor at night. **One run each.** The benchmark has no GPU times; they are not available here.

- Against *before*, over the 42 common scenes: average picture rate **6.7 % lower**, 1% low **9.7 % higher** (geometric means).
- Against *hotfix*, over all 53: average 1.1 % lower, 1% low 12.7 % higher. Harbor Pier at Night +19 %, Outpost at Night +13 %; River Estuary −10 %, Underwater Lab and Ocean Dive −9 %. The causes of the slower ones were not looked for; single runs differ by several percent.
- Slowest: Metro Entrance from Afar and Underground Metro, 107 FPS each.
- Lowest 1% low: Felling and Mining, 41 FPS, with the longest frame of the run, 60 ms. It was 49 and 51 FPS in the earlier runs.

| Scene | FPS before | FPS hotfix | FPS now | 1% low hotfix | 1% low now | p95 now, ms | p99 now, ms | Longest now, ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Sunrise over the Water | 180 | 176 | 170 | 93 | 105 | 7.4 | 8.4 | 22.4 |
| Coastal Awakening | 162 | 148 | 141 | 85 | 99 | 8.9 | 9.4 | 11.8 |
| Coast from Above | 164 | 148 | 144 | 86 | 97 | 8.8 | 9.3 | 13.9 |
| Into the Wilderness | 153 | 142 | 135 | 91 | 98 | 9.2 | 9.6 | 11.6 |
| Felling and Mining | 145 | 140 | 131 | 49 | 41 | 9.3 | 13.3 | 60.1 |
| Abandoned Outpost | 153 | 145 | 136 | 85 | 98 | 8.6 | 9.5 | 14.3 |
| Rain over the Wetland | 129 | 143 | 132 | 88 | 84 | 8.8 | 9.9 | 30.2 |
| After the Rain | 158 | 153 | 143 | 101 | 93 | 8.3 | 9.6 | 12.8 |
| Against the Storm | 186 | 182 | 168 | 127 | 115 | 7.1 | 7.9 | 11.9 |
| Homestead | 150 | 144 | 135 | 97 | 97 | 9.1 | 9.8 | 11.0 |
| Mountain Horizon | 173 | 157 | 147 | 105 | 98 | 8.6 | 9.2 | 13.6 |
| Campfire Clearing | 146 | 141 | 134 | 93 | 92 | 9.4 | 10.0 | 13.6 |
| Sunset over the Sea | 218 | 209 | 193 | 141 | 126 | 6.9 | 7.5 | 8.8 |
| Fire and Torch at Night | 152 | 153 | 143 | 104 | 106 | 8.2 | 9.0 | 9.9 |
| Coastal Railway | 117 | 132 | 126 | 88 | 93 | 9.2 | 10.2 | 12.0 |
| Train Cab | 143 | 139 | 129 | 97 | 94 | 9.4 | 10.4 | 11.1 |
| Railway Bridge | 153 | 149 | 139 | 95 | 100 | 8.9 | 9.6 | 10.6 |
| Double Track Junction | 136 | 135 | 125 | 86 | 86 | 9.5 | 10.8 | 14.3 |
| Road Junction | 140 | 140 | 130 | 78 | 75 | 9.2 | 10.4 | 28.9 |
| Underground Metro | 121 | 117 | 107 | 77 | 57 | 10.9 | 12.4 | 33.6 |
| Night Metro | 134 | 131 | 121 | 84 | 81 | 10.3 | 11.7 | 13.8 |
| Forest Zipline | 89 | 128 | 120 | 85 | 87 | 10.2 | 11.0 | 12.1 |
| River Estuary | 198 | 186 | 168 | 117 | 93 | 7.7 | 9.0 | 17.4 |
| River Rapids | 128 | 125 | 118 | 83 | 87 | 10.1 | 10.7 | 12.9 |
| Lighthouse Coast | 148 | 149 | 138 | 102 | 90 | 9.0 | 9.8 | 16.9 |
| Boat Journey | 148 | 147 | 140 | 94 | 105 | 8.7 | 9.2 | 11.0 |
| Ocean Dive | 210 | 205 | 187 | 144 | 138 | 6.5 | 6.9 | 7.9 |
| Underwater Lab | 223 | 223 | 203 | 133 | 148 | 6.0 | 6.4 | 7.9 |
| Mountain Snowfall | 141 | 140 | 131 | 93 | 96 | 8.8 | 9.6 | 13.0 |
| Supply Drop | 133 | 123 | 122 | 69 | 72 | 9.3 | 10.3 | 34.3 |
| Stone Ore | 148 | 150 | 138 | 107 | 101 | 8.4 | 9.3 | 12.9 |
| Metal Ore | 145 | 126 | 140 | 44 | 90 | 8.2 | 9.2 | 16.8 |
| Sulfur Ore | 152 | 144 | 156 | 79 | 87 | 7.6 | 9.0 | 15.1 |
| High Quality Metal Ore | 144 | 132 | 142 | 69 | 93 | 8.2 | 8.9 | 16.5 |
| Outpost by Day | 144 | 128 | 136 | 68 | 95 | 9.0 | 10.0 | 11.5 |
| Outpost at Night | 153 | 124 | 140 | 69 | 103 | 8.9 | 9.4 | 10.4 |
| Harbor Yard | 204 | 155 | 169 | 87 | 99 | 7.8 | 8.7 | 13.3 |
| Harbor Pier at Night | 152 | 120 | 142 | 74 | 93 | 8.9 | 10.0 | 12.7 |
| Deep Wreck | 255 | 222 | 223 | 110 | 122 | 5.8 | 7.1 | 15.9 |
| Middle Wreck | 180 | 170 | 176 | 85 | 119 | 7.6 | 8.0 | 10.0 |
| Shallow Wreck | 183 | 203 | 206 | 107 | 132 | 6.4 | 7.3 | 9.3 |
| Harbor Containers | – | 158 | 166 | 87 | 113 | 7.9 | 8.3 | 10.3 |
| Inside the Outpost | – | 135 | 142 | 82 | 102 | 8.9 | 9.3 | 10.9 |
| Inside the Outpost at Night | – | 137 | 144 | 76 | 104 | 8.7 | 9.3 | 10.0 |
| Storm over Burning Trees | – | 110 | 119 | 65 | 72 | 10.1 | 11.1 | 25.8 |
| Animals in Dense Forest | – | 116 | 122 | 68 | 98 | 9.3 | 9.9 | 10.9 |
| Trees up Close | – | 112 | 123 | 55 | 98 | 9.3 | 9.8 | 11.1 |
| Metro Entrance from Afar | – | 97 | 107 | 48 | 71 | 11.2 | 12.5 | 26.5 |
| Deep Harbor Station | – | 163 | 167 | 83 | 112 | 7.8 | 8.4 | 10.7 |
| Deep Island Station | – | 160 | 163 | 87 | 115 | 7.9 | 8.4 | 10.1 |
| Ride under the Sea | – | 171 | 180 | 90 | 111 | 7.3 | 8.2 | 12.9 |
| Arrival at an Island Station | – | 112 | 127 | 65 | 99 | 9.1 | 9.7 | 10.6 |
| Development Island | 174 | 161 | 165 | 74 | 106 | 7.7 | 8.4 | 11.3 |
