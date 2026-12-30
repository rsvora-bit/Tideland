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

- The first visit to the pier of the Harbor has one hitch of about 0.1 s some seconds after arriving. It was there before as well and does not come back on later visits. The processor waits for the graphics driver while the game creates nothing new; the cause was not found.
- The Outpost and a crowd of animals stand at 2.6 M triangles; from the tower of the Outpost it is more. The metro still draws the surface and has 560 calls.
- All numbers are from a browser without a window. A run in a window (`TIDELAND_QA_HEADED=1`) belongs to the playtest.
