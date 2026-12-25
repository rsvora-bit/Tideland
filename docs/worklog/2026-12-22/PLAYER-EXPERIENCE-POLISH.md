# v0.19 player experience polish and independent review

Date: 2026-12-22. Base: `c1cd6e9d` (dev). Branch: `transfer/claude-v019-player-polish`.
Hardware: Apple M5, Chrome 159, ANGLE Metal, seed 731942. Windows/RTX and CI: **not run**.
Raw output is local under the ignored `test-results/`.

## For Codex

`codex/v0.19-antigravity-prep` at `e89bc17b` already contains this branch up to `5c1138b8`. Still to do:

1. Cherry-pick `c3d1fc3c` (audio device opened while loading). Applies cleanly. Skip `b138c80f`; it only moved a helper.
2. Apply `candidate-foliage-and-viewmodel.patch` (this folder) with `git apply`. It is written against `e89bc17b` plus `c3d1fc3c`; a dry run on `e89bc17b` also applied. It fixes blockers A and B below. With both, 1061/1061 unit tests and typecheck passed.
3. Decide blockers C and D.

### Candidate blockers

| | Finding | Evidence | State |
| --- | --- | --- | --- |
| A | Tree leaves are opaque cards and distant conifers are solid green boxes. `useGeneratedTreeModels()` uses one untextured foliage material and `splitTreeAssetMesh()` deletes leaf UVs. | 19 matched views, dev vs candidate | Patch, checked in 5 views. Leaf coverage at distance looks thin; needs an art check |
| B | V4 hands load after entering the world and only in production builds. 17 programs link about 200 ms after the click, longest frame 401 and 83 ms (2 runs). QA builds exclude the V4 hands, so no QA or budget run covers them. | Production build probe | Patch: 0 late links, no frame above 25 ms (3 runs). QA coverage still missing |
| C | Triangles 3,150,236 against a budget of 2,600,000 (dev 2,363,492). Forest view 3.21 M. | `m5-startup-benchmark`, 6 of 6 runs | Open. Do not relax the budget |
| D | All 192 granite outcrops hang above the terrain, clearance up to 1.06 m, three of them visible at spawn. **Also on dev.** `useLegacyGeneratedRockModels()` embeds by `+scale.y*.14`, which lifts instead of sinking. | Vertex-to-terrain check on both builds | Open. Positions and colliders are covered by the v0.16 parity contract, so this needs an owner decision |

Minor: the vitals panel covers part of the held item in the lower right.

## Fixed here

| Area | Problem | Fix |
| --- | --- | --- |
| Startup | About 33 programs were linked in the first menu frames and 2 in the first gameplay frame, because warm-up used four point lights and live frames three | Warm both torch states for the real output target, warm all tools, keep single-user tool materials |
| Startup | Creating the `AudioContext` blocked the New Game click for 130-400 ms | `audio.start()` is called while loading; audio code unchanged |
| Movement | Sprinting into a wall kept footsteps, bob and stamina drain | Speed is the distance actually covered; blocked sprint stops |
| Movement | A jump hung under a ceiling for about 18 frames | Ascent ends on contact |
| Input | Extra click after closing the inventory or map by key; keys lost while acquiring the lock; W stuck after Command on macOS; Ctrl+key browser shortcuts while crouching | Fixed in `Input.ts` and `GameApp.ts`. Chrome reserves Ctrl+W, so leaving with Ctrl held asks first |
| Gathering | Full inventory gave 22 refusals in 3 s; wrong tool was silent; food unusable while aiming at a tree; no hand motion when consuming | Normal cadence (4 in 3 s), message, consumption works and moves the hand |
| Onboarding | After the first shelter the hint named a hammer the player could not have; nothing pointed to the lost pack | Hints follow tools, furnace, smelting, hammer, workbench; lost pack distance. EN/CS, nothing saved |

`95cebd57` alone has three warm-up lines misplaced; `5c1138b8` corrects it. Take both.

## Startup measurements

`scripts/m5-startup-benchmark.mjs`, interleaved, alternating order, 480 frames, ranges in ms.

| Build | Runs | Menu ready | Game entry | First frame |
| --- | ---: | --- | --- | --- |
| dev `c1cd6e9d` | 9 | 4747-6093 | 416-523 | 43-107 |
| this branch `c3d1fc3c` | 9 | 3848-6163 | 74-169 | 7-12 |
| candidate `e89bc17b` | 6 | 2748-3420 | 166-220 | 2.3-3.2 |
| candidate + `c3d1fc3c` | 6 | 2441-4135 | 32-39 | 2.1-2.7 |

- The machine was not idle (load 4.7-7.2 in the dev/branch series). GPU p95 exceeded 12.5 ms in nearly all runs of every build, so this is not a GPU acceptance.
- Menu readiness on this branch did not improve measurably and exceeded 5500 ms in 3 of 9 runs (dev 4 of 9). One run of this branch passed 17/17.
- An earlier series was discarded for the verdict: another process loaded the GPU in rounds 3-4 and my own probe disturbed round 5. It exposed the audio cost, before `c3d1fc3c` game entry on this branch was 438-562 ms.
- Candidate rows are QA builds and therefore exclude the V4 hands (blocker B).
- A random seed rebuilds the world: 1.7-1.9 s entry on 5 seeds. The entry budget covers only the prepared island.
- If the browser allows autoplay, ambient sound can now start in the menu before the first click.

## Checks

- Typecheck passed; 993/993 unit tests in 132 files (`verify-version-archive` excluded). One earlier run timed out in unrelated tests at load 18-23 and passed when repeated.
- Production build passed and contains no QA bridge.
- Browser QA passed: player polish 5/5 including real pointer lock (also on the candidate), harvesting, survival, death/respawn, starter shore, CP06, cooking, tech tree, combat, ranged, firearm, shotgun, CP02 lifecycle, interface20, menu settings, testing mode, door lock, tree culling, tree and rock collision.
- Failing identically on unchanged dev, not addressed: `polish-qa` (LMB gathering), `camera-fov-qa`, `building-grades-qa`, `polish-settings-qa`.
- Chrome closed long headless runs after about 30 s on both builds; those suites were run in Playwright's headless shell.
- One combat run failed the Quarry Maul assertion and passed on repeat; cause not established.

## CP01-CP08

| CP | State | Evidence | Missing |
| --- | --- | --- | --- |
| 01 Startup | Partial | Table above; no late shader links in QA | Reliable 17/17 on an idle Mac; blocker C |
| 02 Movement and input | Done locally | Real Rapier tests, input tests, pointer-lock QA | Jumping up a 58 degree slope still works: design decision |
| 03 Viewmodel | Partial | Earlier RTX 5060 reports for the prototypes; V4 hands shown in production | Blocker B, QA coverage, grips other than the rock |
| 04 Audio | Done locally | CP04 worklog; context runs after the first click with autoplay blocked | Listening test, Windows |
| 05 Harvesting | Done locally | Yields, cadence, tree culling and collision QA | CI |
| 06 First 30 minutes | Done locally | Tech tree, death, survival, starter shore QA; 6 seeds with wood, fiber, stone and food within 14 m | Play-through by a person |
| 07 Graphics and debt | Partial | CP07 worklog, production exclusion | Blockers A, C, D; memory soak not repeated |
| 08 Release | Missing | - | Full-release CI, RTX 5060, owner approval |

## Visual audit of `e89bc17b`

Vegetation in water: none seen in the 19 views. Ground repetition: not conspicuous in those views. UI: compass and HUD readable; other screens not audited.
Not verified: LOD transitions in motion (the image-difference metric was inconclusive) and grips other than the rock.
