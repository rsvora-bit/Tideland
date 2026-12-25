# Final v0.19 hotfix (2026-12-24)

Base `882650da` on `dev/v0.19.0-player-experience`. Measured on Apple M5, macOS, Chrome with ANGLE Metal. **Nothing here was measured on Windows or the RTX 5060.** Main, tags and releases are unchanged. Two screenshots named in the request (kitchen, coloured spheres) did not arrive with it; both places were found by playing.

## What changed

| Request | Now | Where |
| --- | --- | --- |
| Jerk on a precise strike | gone, see below | `eyeView.ts`, `GatheringFeedback.ts`, `oreVisuals.ts`, `environment.ts` |
| Covered information | messages lie above stations and the map; station controls in one bar; F3 readable and hidden under full-screen panels | `StationUI.ts`, `ui-v19.css` |
| Workbench and tech tree | drawn tree of all 11 research nodes and 33 recipes, crafting tab, search, pan, zoom, benches I to III | `techTreeLayout.ts`, `TechTreeUI.ts`, `tech-tree.css` |
| Barrels | real hit points 50 and 35, junk heap 40; damage saved | `containers.ts`, `ContainerField.ts` |
| Development Island samples | name plate and detail by aiming | `materialSamples.ts` |
| Getting up | both hands on the real ground, item back afterwards, calm mode | `pushUp.ts`, `wakeUp.ts` |

## The jerk

A strike on the red cross did three slow things in one frame: about 100 ray tests through every triangle of the ore to find the next cross, a new shader program for each hit mark, and building the next mined shape. Now the triangles are sorted once by direction from the eye, the hit marks reuse their materials, and the next shape is prepared between strikes.

Longest frame after a precise strike, over a calm frame, median of nine strikes in ms. The first two columns come from an unminified build with the profiler on, the last from the limit check without it (`test:strike-hitch`, limit 8 ms):

| | Before | After | Check |
| --- | --- | --- | --- |
| Stone | 23.7 | 4.3 | 4.8 |
| Metal | 31.7 | 3.5 | 5.1 |
| Sulfur | 35.0 | 3.6 | 4.8 |
| High-quality metal | 27.2 | 3.7 | 4.5 |
| Tree | 3.7 | 1.9 | 2.8 |

## Tests changed on purpose

- `containers-cooking-qa`: a barrel now breaks by hit points (7 blows of the rock for the blue one) instead of 3 blows.
- `tech-tree-qa`, `interface20-qa`, `cp06-progression-qa`, `first-half-hour-qa`: the workbench opens straight on the tree, and a node is chosen before its button is pressed. What they check stayed.
- `swim-wake-qa` gained three checks: hands on the ground, item back, and waking on a slope of 31°. The last one found the eyes 0.11 m over the ground; fixed, now 0.17 m.
- New: `eye-view`, `tech-tree-layout`, `push-up` unit tests and `strike-hitch-qa`.

## Pictures, same camera

| | Before (`882650da`) | After |
| --- | --- | --- |
| Workbench II | ![Workbench II before](../../screenshots/v0.19/hotfix2/workbench-before.webp) | ![Workbench II after](../../screenshots/v0.19/hotfix2/workbench-after.webp) |
| Kitchen, a recipe without its ingredients | ![Kitchen, a recipe without its ingredients before](../../screenshots/v0.19/hotfix2/kitchen-before.webp) | ![Kitchen, a recipe without its ingredients after](../../screenshots/v0.19/hotfix2/kitchen-after.webp) |
| Blue barrel after one blow | ![Blue barrel after one blow before](../../screenshots/v0.19/hotfix2/barrel-before.webp) | ![Blue barrel after one blow after](../../screenshots/v0.19/hotfix2/barrel-after.webp) |
| F3 | ![F3 before](../../screenshots/v0.19/hotfix2/f3-before.webp) | ![F3 after](../../screenshots/v0.19/hotfix2/f3-after.webp) |
| Getting up | ![Getting up before](../../screenshots/v0.19/hotfix2/getting-up-before.webp) | ![Getting up after](../../screenshots/v0.19/hotfix2/getting-up-after.webp) |

The two pictures of getting up are taken at about the same moment of the movement, not at exactly the same frame.

## Results

Game code under test: `64e5f3a4`. Later commits change documents, pictures and one test only.

| Check | Result |
| --- | --- |
| TypeScript, production build without test hooks | clean |
| Unit tests | 1,432 of 1,432, and the version archive test |
| Browser suites | 39 of 40 in the full round. `map-qa` failed once: it read the title of the target card before the next frame drew it. The check now waits for the title; the whole suite passes 32 of 32. `first-half-hour-qa` ran into the seven-minute limit of the runner, see below |
| Workbench | `tech-tree-qa` 50 checks; looked at in 1280×720, 1920×1080 and 2560×1440 |
| Swimming, waking | 15 of 15 and 11 of 11 |
| Precise strike | 10 of 10 |
| Terrain tiling | passes on `422cff86` |
| First half hour with real keys, shortened to 12 minutes | first research 6:03, house with door and roof 7:26; health 100 at the end; save and load 6 of 6. After the house the script stayed inside and could not reach four stones, as in the last package |
| Frame counter | 10 of 10 |

**Even frames** (visible window, 60 Hz display, High): forest, coast and meadow while turning, walking and sprinting: 60 FPS, p95 18.3 to 18.7 ms, no frame over 25 ms. VSync on 60.2, VSync off 60.0: this display and browser never showed more than 60, so a real run above the refresh rate is not verified here. Limit 30 held. With VSync off and limit 60 one run gave 54.5 FPS with seven frames over 25 ms; the counter agreed with the independent count. That run was not repeated.

**Benchmarks** (1280×720, no frame limit), average / slowest 1 %:

| Cinematic, in this order, 75 s pause before each | |
| --- | --- |
| old build | 108 / 66 |
| new build | 108 / 67 |
| new build | 110 / 74 |
| old build | 110 / 68 |

Quick, in this order: new 211.4, old 158.5, old 129.2, new 130.6 average FPS. The computer warms up, so only runs beside each other can be compared. No loss of speed was found. The 134.9 of the last package came from a cooler computer; its build gives 108 to 110 today.

## Known limits

- Windows and the RTX 5060 are not measured.
- Metal samples look black: the game has no sky reflection for materials. Planned for v0.20 (G1).
- The sample labels of the far material review on the Development Island were not checked in a picture.
- The workbench tree is complete. Left for v0.20: a filter for what can be made now, and pinning a goal to the screen.
- The hands of the getting-up movement cast no shadow on the ground.
- Limits of the [last package](FINAL-PACKAGE.md#known-limits) still hold: dense forest over the wished GPU time, menu in 7 to 11 s on the M5.
