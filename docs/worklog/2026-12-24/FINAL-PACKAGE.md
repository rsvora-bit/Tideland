# Last package before the v0.19 playtest (2026-12-24)

Base `0d18e945` on `dev/v0.19.0-player-experience`. Measured on Apple M5, macOS, Chrome with ANGLE Metal, unless said otherwise. **Nothing here was measured on Windows or the RTX 5060.** Main, tags and releases are unchanged.

## What changed

| Area | Now | Where |
| --- | --- | --- |
| Swimming arms | alternating strokes on the surface, wide strokes under water, sculling when still; stroke speed follows real speed; the item is put away and comes back | `swimStroke.ts`, `SwimArms.ts` |
| Frame numbers | interval between drawn frames, processor time and GPU time are separate; VSync off shows an upper limit of what the screen can present | `FrameMeter.ts`, `FrameLoop.ts` |
| Woods (world revision 9) | groves with a core, an edge and glades; ten new kinds of trees | `woods.ts`, `woods.glb` |
| Birds | several places per tree, reserved while a bird flies there | `birdLife.ts` |
| Small animals | squirrel, crab, frog, butterfly, dragonfly; also in old worlds; not saved, not hunted | `critterLife.ts`, `Critters.ts` |
| Collisions | logs, windthrow, thick branches, posts and signs by their drawn shape | `solids.ts`, `solidAudit.ts` |
| Weak spot | plain red cross; placed only where the whole cross can be seen and struck; moves when the player's new position hides it | `GatheringFeedback.ts` |
| Loot | barrels, junk heaps, food crates, bags ([table](../../LOOT-AND-COOKING.md)) | `containers.ts`, `ContainerField.ts` |
| Map | shaded relief, contours, layers, up to 24 named markers in the save | `MapPainter.ts`, `mapRaster.ts`, `mapMarkers.ts` |
| Stations | new workbenches I to III, field kitchen, reinforced chest ([models](ART-V6.md)) | `cooking.ts`, `stations.ts` |

## Found while testing

- The weak spot could hang over the edge of an ore, where no strike reached it. Fixed, with a unit test.
- A precise hit on a worn high-quality ore could lose its bonus to rounding. A precise hit now always gives at least one more.
- Two weak-spot checks of `marks-throwing-qa` aimed sideways to the view instead of along the surface; on a slanted face that is beside the cross. The aim was corrected, the expected yields were not changed.
- The source copy of the revolver icon was older than the shipped one, so `verify-world-art-production-assets.mjs` failed. The source now matches; the old picture is kept in `icons-v4-superseded`.
- The terrain tiling check waited for the draw calls of the whole scene to settle. Moving animals never let it. It now follows the terrain's own figures; no limit was raised.

- Closing the map and opening a crate at once could leave the crate without a mouse cursor: the mouse lock came late. With a delayed lock the old build failed 5 of 6 tries, the new one none (`test:late-mouse-lock`).
- The first falling leaf compiled a shader during play. The leaves are now made while loading. Two small shadow programs are still compiled on the first walk, as before this package.
- The F3 panel covered the first line of the current task, and the robin was bright orange from below. Both fixed.
- Four older checks were adjusted: the tree count (2,900 became 3,795) and the number of fallen logs (at least 170 instead of 180; 178 lie there now) follow the new woods, the research count is 11 with the field kitchen, and the old-world fixture of `polish-qa` now moves the player's body too, because a save during the reload sometimes put the player in the sea. The old build does that as well.

- The scripted player of `first-half-hour-qa` struck the middle of a tree. Four new kinds fork low or lean, so the middle can be air, and it built on slopes. It now looks for the trunk, fetches stone and picks flat ground. The game was right: in 36 views of these trees the visible trunk could always be struck. In the last run the script stayed inside its own house, because it does not know how to walk out through a door.

## Kept on purpose

- Needles, thin boughs between them, bushes, reeds, leaves and grass are not solid.
- Two flat granite slabs on the Development Island and the loose sheets of a junk heap have small gaps between picture and collision, below or near step height.
- Red fuel barrels wait for liquid fuel; today they would have no use.

## Results

Code under test: `cc4618a8`. Later commits change documents and pictures only. All pictures: [gallery](../../V0.19-GALLERY.md#last-package-before-the-playtest).

| Check | Result |
| --- | --- |
| TypeScript, production build without test hooks | clean |
| Unit tests | 1,415 of 1,415, and the version archive test |
| Browser suites | 39 suites of the full round pass, on builds between `228e8d94` and `cc4618a8`; suites touched by a later fix were run again |
| First half hour with real keys, no test mode | seed 240924: workbench I 3:41, first research 6:03, house with door and roof 7:26 of game time. A full 30 minutes: health 100, food 87, water 79, memory 279 to 306 MB after loading. Save and load 6 of 6 in every run |
| Red cross | 41 of 41: every ore and trees; precise hits give 26 to 27 for 18 plain ones |
| Collisions | new world, old world (revision 6) and Development Island pass; 63,104 sampled points; no sprint ended inside a log |
| Terrain tiling | passes in all four tile sizes and all scenes; birds, small animals and falling leaves are now left out of the comparison like the wildlife before |

**Even frames** (`test:frame-measure`, visible window, 1920×1080, High, 60 Hz): the counter agreed with an independent count of drawn frames in all six modes, and limits 30, 60 and 90 held. Turning, walking and sprinting in the forest, on the coast and on the meadow: 60 FPS, p95 17.5 to 17.6 ms, no frame over 25 ms. GPU timer values in that window are higher than the frame interval (18 to 31 ms) because frames overlap there, so they are not used as a budget.

**Benchmarks** (1280×720, no frame limit, order matters because the computer warms up):

| Run | Average FPS | Slowest 1 % |
| --- | --- | --- |
| Quick, new build first | 214.5 | 81.9 |
| Quick, old build second | 160.4 | 71.5 |
| Quick, old build first | 146.5 | 81.6 |
| Quick, new build second | 132.8 | 65.6 |
| Cinematic, new build, 14 places | 134.9 | 66.9 |

The build that ran first won both times, so this shows no clear gain or loss. The benchmark island also has the new woods in the new build.

**Denser woods, old to new build** (High, M5): trees 2,900 to 3,795; draw calls in the forest 206 to 255; JavaScript memory 247 to 269 MB; processor time per frame 4.9 to 5.6 ms (clearing), 5.1 to 6.2 (forest), 3.7 to 4.5 (edge), 4.4 to 5.3 (wetland), 4.1 to 4.1 (meadow). GPU p95 on the clearing 12.17 to 14.23 ms in five runs, under the preliminary 14.5 ms.

## Known limits

- Windows and the RTX 5060 are not measured.
- Processor time grew by about 0.7 to 1.1 ms in wooded places, more than the 10 % aimed for. In the dense forest GPU p95 stays about 28 to 29 ms on the M5 in both builds.
- Median GPU time on the clearing was over the older 11.5 ms limit in two of five runs. Opening the menu takes 7 to 11 s here; the 5.5 s limit was missed by the old build too.
- Some new trees share leaf pictures; willow crowns look a little blocky.
- The map is slightly softer than a 4K screen and blurs for a moment while zooming.
- Denser woods and containers appear only in new worlds.
