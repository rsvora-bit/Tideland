# v0.19.0 last playtest hotfix

Branch `dev/v0.19.0-player-experience`, unpublished. Starting point `8695a4fe`. Machine: Apple M5, 60 Hz display, Chrome with ANGLE Metal, reference seed 731942. **Nothing here was measured on the RTX 5060**; that part is prepared in the [Windows handover](../2026-12-22/WINDOWS-TEST-HANDOVER.md#last-playtest-before-the-release-2026-12-24).

## Commits

| Commit | Content |
| --- | --- |
| `9ef41417` | Weak-spot marks on the visible surface, throwing, picking up with E |
| `43d02d93` | Solid shapes of rocks, logs and driftwood |
| `c7bbb7a9` | Lightning and thunder, falling leaves, puddles that dry, rain collectors that fill |
| `97dd35a0` | Seven kinds of birds, sound catalogue and balance |
| `b9c46284` | Living menu picture, frame counter |
| `94de5525` | Seven abandoned places (world revision 8) |
| `f5aae78b` | Swimming, diving, waking up on the beach |
| `368362aa` | Development Island, walking benchmarks, renewal, progression and visual audit |
| `290ce118` | The starting rock never breaks; material preview on current rocks |
| `020dca9d` | Cause of death, direction of the first sound, rock QA by shape, trial that builds a house |
| `f832b132` | Test buttons stay under the mouse |
| `60e84863` | Log, pictures, checklist; benchmark QA for route 6.0.0 |
| `8ab76691`, `765bc83d` | Development Island: the chosen test material stays when the rock shapes are switched; browser QA follows the new rules; **last change of the game code** |

## First half hour without cheats

`npm run test:first-half-hour` plays with real keys and mouse: new world, seed 240924, no test mode. Game time:

| Reached | Time | Reached | Time |
| --- | --- | --- | --- |
| Awake on the beach | 0:09 | Workbench I | 3:55 |
| 60 fiber | 0:19 | Water pouch | 4:23 |
| Hatchet | 1:16 | Four caches | 5:51 |
| Pickaxe | 1:20 | First research | 6:46 |
| Processor | 2:47 | Sleeping roll, campfire | 7:35 |
| Metal | 3:41 | House with a door and roof | 8:19 |

After 30 minutes: health 100, food 87, water 78. Menu, page reload and Continue kept items, stations, research, buildings, taken resources and position (6 of 6). JavaScript memory stayed between 251 and 278 MB. The script knows the recipes and places, so a person will be slower.

What stood in the way:

- **Fixed:** the starting rock could break. Without another tool there was no way back.
- **Fixed:** nothing on the island ever came back. Plants, animals and scavengers now do.
- **Fixed:** the death screen did not say what killed you.
- **By design:** a hatchet lasts about two minutes of steady felling; a full pack stops gathering with the message "Inventory full"; a missing material is named at the recipe.
- One earlier run ended at 5:52 because the browser page crashed while a second browser rendered beside it. Two full runs after it did not repeat this, and memory did not grow. The cause is not known.
- One earlier run died at night in its 30th minute. The screen did not show the cause then.

## Results

Unit tests, the material (shard 3), shared and rock-shape suites of the Development Island ran on the last code (`765bc83d`), the 31 further browser suites on `8ab76691`, one line of the Development Island tool earlier. (`765bc83d` differs from `f832b132` only in the Development Island tools and the accelerated QA benchmark). Menu and settings, saving under water and performance ran on `f832b132`. The other browser suites and the 30-minute game ran on the code of `020dca9d`; `f832b132` changes only the layout of the Shift+F3 panel. The material suites of the Development Island ran on `290ce118`, the first of them on an earlier build.

| Check | Result |
| --- | --- |
| Unit tests (`npm test`) | 1335 of 1335 in 193 files |
| TypeScript, production build | clean; no QA hooks in the production files |
| Shader styles in the production build | 5 of 5 |
| Swimming / waking up | 13 / 8 |
| Marks, throwing, picking up | 36 |
| Storm, puddles, collectors | 12 |
| Birds and spatial sound | 16 |
| Abandoned places | 6 |
| Development yards | 13 |
| Menu and frame counter | 9 |
| Requested files: new world / old world / Development Island | 6 / 4 / 4 |
| Menu and settings | 27, four runs in a row |
| Tech tree | 50, with 6 reloads |
| Torch / startup / playtest hotfix | 9 / 12 / 45 |
| Death and return | 9 of 10 runs, see below |
| Save and load under water, new and old world | works, the swimmer comes up |
| Development Island: materials, shared, gallery, vegetation, rendering | 324, 324, 358, 392, 392, 392, 85, 65, 100, 84 |
| Solid world: new, Development Island, old world | 4 / 4 / 4 |
| Rock collision by the drawn shape | 6 |
| Quick and Cinematic benchmark, valid results, menu back | pass; cancelled twice and started again: valid |
| 31 further browser suites of the repository | pass, 7 of them after the corrections below |
| Rock shapes with the chosen material (Development Island) | 4 |

The full set found what the chosen suites had missed:

- **Real error, fixed:** switching the rock shapes on the Development Island dropped the chosen test material. Full Release QA would have stopped on it.
- **Outdated expectations, corrected:** deer, combat and scavenger QA expected a killed animal to be missing after loading. Its record now stays, so that it can return days later. The checks are stricter now: it must be dead, not drawn, and a deer or other hunted animal must give no second loot.
- World, world art, testing mode and tree suites counted 8 places, revision 7, four gauges and puddles that appear at once. They now follow the small outposts, revision 8, the hidden air gauge and puddles that collect in time.

Not passed or not run, none of them part of the Quick CI:

- `test:terrain-tiling` (a measuring tool) stopped: it waits for 2.2 s in which the number of drawn objects does not change, and that did not come within 15 s. Moving birds and leaves are the likely reason; this was not examined further.
- `test:development-impostor-distance` and `test:website-performance` need their own server pages and were not run. The future-version page check passed.

The death check failed once at its last step (building after the return) while another browser ran beside it. The runs after that passed. The tech tree check failed once in the same way (focus after closing the workbench) and then passed three times at that step.

## Performance, Apple M5, High

Five cold runs right after two hours of tests **failed**: graphics p95 13.87, 14.54, 15.09, 16.44 and 16.11 ms, rising with every run. After four minutes of rest the build of `d90b7e2d` (before this hotfix) and the current one were measured in turns:

| Round | Before: p50 / p95 / menu | Now: p50 / p95 / menu |
| --- | --- | --- |
| 1 | 12.19 / 13.85 ms / 6.7 s | 12.21 / 13.73 ms / 5.0 s |
| 2 | 11.76 / 13.42 ms / 10.6 s | 11.87 / 13.12 ms / 5.2 s |
| 3 | 11.35 / 12.96 ms / 10.6 s | 11.55 / 13.24 ms / 5.3 s |
| 4 | 11.90 / 13.38 ms / 10.6 s | 11.72 / 13.50 ms / 5.3 s |

- Birds, leaves, marks, places and water did not make the graphics slower. Now the p95 is under the approved 14.5 ms (reference 12.5 ms) in all four rounds.
- Not met: the older median limit of 11.5 ms, by 0.05 to 0.7 ms. No limit was changed.
- A warm computer goes over 14.5 ms. The margin is small.
- At 1440 × 900 with the 60 Hz limit, the clearing, the shore with gulls, a storm, swimming and diving all kept 60 FPS; 99 % of frames were under 16.9 ms. None of the new scenes took more graphics time than the clearing.
- Quick benchmark twice: 59.9 and 60.0 FPS; slowest 1 % 51.5 and 59.5 FPS; longest frame 33 and 17 ms.
- Cinematic benchmark, 14 scenes: 60.0 FPS; slowest 1 % 56.2 FPS; longest frame 50 ms.

## Known limits

- RTX 5060 and Windows: not measured. Owner: Roman and Codex.
- Full Release QA in GitHub Actions has not run on this version.
- Some steep banks are slow to climb: one of four was climbed within 10 seconds.
- Trees, ores and island crates do not come back. A new world holds far more than one player needs.
- Animals do not swim. Salt water has no effect when swallowed.
- The screenshots mentioned in the task did not reach this session; the work followed the text.
- The rocks of the Development Island have no before and after pair, because the island was laid out anew.

## Pictures and videos

[Gallery of the last hotfix](../../V0.19-GALLERY.md#last-hotfix). `scripts/qa/visual/short-videos.mjs` records short videos with sound; they are not in the repository.
