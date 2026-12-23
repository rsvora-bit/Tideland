# v0.19 final playtest hotfix

Branch `transfer/claude-v019-final-integration`, after `c082432d`. Roman's screenshots did not arrive with the task, so every defect was reproduced in the game from the written notes. Measurements: Apple M5, Chrome with ANGLE Metal, 1600×900, High, seed 731942, unless noted. No RTX 5060 run and no CI run belongs to this log.

## Causes and fixes

| Report | Cause | Fix |
| --- | --- | --- |
| Turning stutters at about 200 FPS | With VSync off, frames were queued without looking at the graphics card, and mouse movement was applied only once per display refresh | One frame in every refresh callback; spare frames only when the card is free and the frame fits; mouse applied at the start of each frame (`FrameLoop.ts`, `Input.ts`) |
| Menu water stutters | The live menu world was capped to uneven steps on other refresh rates | Original coast picture, moved by a worker at the display rate. The world rests behind it |
| Benchmark camera jumps over trees | Four of six stored paths were blocked by the revision 7 terrain, so a fallback flight ran | New walked paths at eye height; `campfire-clearing` replaces `open-country` |
| Brown floating squares | Soil sample planes and path strips of the Development Island | Paths are painted into the ground material; samples are hidden |
| Rocks and ores float | The Development Island was excluded from seating; loose vein pieces belonged to the older ore models | Seating on every island; small solid rocks grow down from their top instead of sinking below step height; old pieces hidden |
| White floating shapes on the Development Island | Untextured old plants of the vegetation comparison were always drawn | Hidden until the comparison is opened |
| Benchmark results missing in history | The validator accepted only protocol 1 (Quick) and 2 (Cinematic) | All published versions are accepted, compared only within one version |

Trunk colliders already follow the V4 bark. No limb thick enough to stop the player hangs below head height on any of the ten tree models, so no branch colliders were added. Fallen forest logs had none and got exact ones; they are now drawn on every quality level.

Also: settings search, FPS limit, honest VSync text, motion blur off by default, torch toggle, Windows path fixes in the biome map tool and asset check, shoreline telemetry name, version in the Settings footer.

## Measurements

| Check | Before | After |
| --- | --- | --- |
| VSync off, time between refreshes while turning, p50 / p95 / max | 33.4 / 83.4 / 100 ms | 16.7 / 16.7 / 16.8 ms; a second run had one 33.4 ms step |
| VSync off, unevenness of the turn | 46 % | 2.8 %; second run 6.1 % |
| VSync on, turning, walking, sprinting: longest frame | 16.8 ms | 16.8 ms |
| 30 s sprint through fresh land, Low / Medium / High / Ultra | not measured | no frame above 25 ms, no new texture, 3 / 3 / 1 / 0 new shader programs |
| Rocks and ores more than 5 cm above ground, Development Island | 34 of 34 outcrops, up to 5.16 m, and 90 loose vein pieces | 0 |

The display of the test machine runs at 60 Hz. High refresh rates need the RTX 5060 test.

### GPU time and the preliminary limit

`m5-startup-benchmark.mjs` (VSync off, 456 draw calls, 2,152,669 triangles) gave p95 13.20, 13.86, 14.01, 15.85 and 17.35 ms in five runs right after two benchmarks. The limit stays 14.5 ms (reference 12.5 ms), so **two of five runs exceed it**. Alternating runs of both builds, p50 / p95 in ms:

| Pair | This build, VSync off | `c082432d`, VSync off | This build, VSync on | `c082432d`, VSync on |
| --- | --- | --- | --- | --- |
| 1 | 12.23 / 13.45 | 11.10 / 11.94 | 19.84 / 22.99 | 20.17 / 22.76 |
| 2 | 11.74 / 13.66 | 10.98 / 12.21 | 19.98 / 23.58 | 20.16 / 20.90 |
| 3 | 12.93 / 16.03 | 11.63 / 13.81 | 21.67 / 23.70 | 21.55 / 23.17 |

At equal pacing the medians match. The likely reason for the difference with VSync off is the clock: the old loop kept the card fully loaded, the new one leaves pauses, and the card then runs slower. The clock itself was not measured. Final approval needs the RTX 5060.

## Tests changed

- `rock-seating.test.ts`: the Development Island is no longer exempt from seating.
- `menu-settings-qa`: the forest backdrop is now a picture; the live camera is checked with Highlands.
- `world-art-qa`: captures its missing v0.9.0 save from the public archive, as it already did for v0.9.1. It had not run since the fixture was lost, so counts and model names of the older island were replaced by those of revision 7. Forest logs are expected complete on every preset.
- `benchmark-qa`: new scene list and protocol version.
- `torch-qa` and `rock-seating-qa` are new, with unit tests for the frame loop, walks, settings search and defaults, torch and logs.

## Known limits

- A browser cannot turn off real VSync; the setting only controls spare frames.
- `development-geometry-qa` does not start within its time under software rendering at 1080p; the older build behaves the same. It passes on real graphics.
- `terrain-tiling-qa` is unstable: see below.
- `benchmark-qa` (software rendering) and `fps-basis-qa` (needs its own server on port 5173 and the old menu) were not completed. The benchmarks were checked with `benchmark-view-qa` on real graphics.
- The path fixes for Windows were tested on macOS only.
- Two scopes of `development-island-qa`, `world` and `vegetation`, failed before this work and were not repaired.

## Results

Unit tests, type check and builds ran on `a5475960`; later commits change documents only.

- Unit tests: 1,236 of 1,236 in 181 files. Excluded: `scripts/verify-version-archive.test.mjs`. Type check: no error.
- Production build: passes, no QA bridge, 445 art files (94.48 MiB) identical to the source.
- Benchmarks with `benchmark-view-qa`, at `ec9fefe6`: Quick valid, 60.0 FPS average, 56.6 slowest 1 %, p95 16.8 ms, longest 33 ms. Cinematic valid, 60.0, 56.5, 16.8 ms, 33 ms. The world was visible in all 103 and 162 looks.
- Saves: a new world and a revision 6 world of an earlier build, and a v0.16 world, continue with all nodes, stations and stacks.
- Rock parity with v0.16, two seeds: 17 checks. Position and kind are equal; rocks are only lower or grow down.
- `world-art-qa` 121 checks, `polish-qa` 70, `tech-tree-qa` 51, `playtest-hotfix-qa` 34, `menu-settings-qa` 27, `torch-qa` 9, `rock-seating-qa` 3 worlds, `rock-collision-qa` 6. About 40 more suites passed during the work on earlier commits of this branch.

### `terrain-tiling-qa`

**Update, same day:** the cause was found and repaired in `f2ae516b`: distant landforms were culled again only after a larger turn, so equal views could draw different rocks. The full run now passes, see the [final integration log](FINAL-INTEGRATION.md). The text below describes the state before.

**Fails, not repaired.** Three full runs of this build failed at different points: once "camera orientation stays fixed" (`64/coast`), twice object parity in `forest-edge` (`256` and `64`), where the drawn count of distant landforms differed. A fourth run was cut off by its time limit. The build of `c082432d`, run in full with only the commit check removed, fails too ("camera orientation stays fixed", `64/forest-edge`), so the hotfix did not introduce it. Two shortened runs (2 s windows) of this build held the camera exactly still in all 18 finished samples. The cause is not known. Landforms are culled again only after 2 m or about 5 degrees of camera movement, so their count can depend on the last small movement; that may explain the parity differences.
