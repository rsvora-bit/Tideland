# Windows RTX 5060 final QA — 2026-12-26

## Candidate and method

- Candidate: `f15b375d4fdbf44c68db0c303d454b1be99dac65` on `dev/v0.20.0-world-survival-overhaul`.
- Production build only, served locally at `http://127.0.0.1:4217/`. No QA bridge was present in the production page.
- Chrome 159 on Windows 11, browser viewport and canvas `2560 × 1305`, device scale factor 1.
- Verified WebGL unmasked renderer: `ANGLE (NVIDIA, NVIDIA GeForce RTX 5060 (0x00002D05) Direct3D11 vs_5_0 ps_5_0, D3D11)`.
- The game's settings UI showed Ultra, Vibrant, 100% render scale, VSync on, and frame-limit setting 0. All three built-in benchmark exports identify seed `731942` and report a valid full route.
- The application's benchmark values are `requestAnimationFrame` / animation-frame measurements. They are not GPU timer-query results and do not prove presented-frame timing through PresentMon. VSync was enabled as requested. The observed mean near 129 FPS is refresh/display paced or otherwise capped; the active monitor refresh was not independently queried during this run.
- p99 is absent from the game's JSON schema. An independent page-level RAF observer recorded raw intervals for Cinematic and Grand. It adds small observer overhead and includes a small number of unassigned scene samples. Quick's first official export completed correctly, but a harness error after export prevented saving its raw observer data. Quick p99 and an independently counted long-frame total are therefore unavailable.

## Built-in benchmark results

| Benchmark | Valid scenes | Average FPS | 1% low FPS | Official p95 | Observer p99 | Long intervals from observer | Historical RTX reference |
| --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| Quick | 6/6 | 128.65 | 64.64 | 8.3 ms | unavailable | raw intervals unavailable; official slowest-FPS value corresponds to about 22.7 ms | 122.8 / 42.4 FPS, `+4.8%` average and `+52.5%` 1% low |
| Cinematic | 14/14 | 129.66 | 95.31 | 8.3 ms | 8.5 ms | 8 intervals >25 ms, 2 >50 ms; max 70.1 ms including 82 unassigned observer samples | 136.2 / 76.4 FPS, `−4.8%` average and `+24.8%` 1% low |
| Grand | 31/31 | 129.18 | 85.03 | 8.3 ms | 8.5 ms | 5 intervals >25 ms, none >50 ms; max 46.0 ms including 88 unassigned observer samples | 133.0 / 73.3 FPS, `−2.9%` average and `+16.0%` 1% low |

The legacy figures are documented in [`PERFORMANCE-HOTFIX.md`](PERFORMANCE-HOTFIX.md) as Roman's earlier RTX 5060 results for the same benchmark. The old record does not identify its exact source commit, refresh state, or raw frame intervals. Treat the arithmetic above as a comparison to the published reference, not as a controlled before/after test. In particular, VSync state in that record is not documented. The current runs used VSync on.

The short Grand average difference does not establish a performance regression. Its 1% low is higher than the historical reference, while its mean is 2.9% lower. Frame pacing clustered around 7.7–8.3 ms under VSync, with a handful of longer RAF intervals. No GPU execution time was measured, so a GPU bottleneck cannot be inferred.

## Additional checks

- Production build for this exact source SHA passed. Build output was written outside the repository. The build log contains a runtime-resolved `./assets/world-art/ui-v19/coast.webp` URL warning and a large approximately 5.4 MB minified chunk warning. The renderer preflight loaded the menu without page or console errors. `window.__TIDELAND` was absent from the production page.
- `stations-v20.test.ts`: 11/11 tests passed. This includes solar charging, battery-backed lamp operation at night, eventual discharge, and station-level validation.
- An isolated, external Vitest check performed an actual BatteryBank save/load through `saveGame` and `loadGame` on test slot 5. Charge increased during daylight, decreased at night, and the remaining `level` was restored on reload. Result: 1/1 passed. The test and profile were kept outside the repository.
- The personal export `C:\Users\rcz97\Downloads\tideland-saves.json` was not present. No personal legacy save was available, opened, or modified. Migration of the owner's older saves is unverified.
- README, project website source, and gallery were checked. They still distinguish the in-development v0.20 candidate from the public v0.19.0 release. No website deployment was performed.

## GitHub CI evidence

- The push Quick CI for `f15b375d4fdbf44c68db0c303d454b1be99dac65` is run [#500](https://github.com/rsvora-bit/Tideland/actions/runs/51959669711), successful.
- The draft PR #27 run [#501](https://github.com/rsvora-bit/Tideland/actions/runs/51971802247) used the exact game SHA `f15b375d` and was cancelled after the documentation commit triggered newer runs. Before cancellation, Quick CI, immutable production and QA builds, website QA, CP03/CP05 integration, CP06 living-world, save lifecycle, interface, tree culling and geometry jobs passed. Historical archive compatibility and v0.16 rock parity were **skipped**, not passed.
- `World QA (Testing Mode)` failed while waiting 120 seconds for the wetness HUD to exceed 20%. Its diagnostics show the game simulation advanced from 3.73 to 7.53 seconds, weather soak reached only 0.029, and the headless renderer produced 83 frames during the wait. Browser errors were empty. This is consistent with the wait depending on slow headless RAF/simulation progression, but it is not yet independently proven to be only an environment issue. No gameplay or assertion was changed.
- Push CI [#502](https://github.com/rsvora-bit/Tideland/actions/runs/51975696870) completed successfully. It was a docs-only change, so the workflow routing skipped the unrelated QA jobs; the honest summary succeeded.
- PR CI [#503](https://github.com/rsvora-bit/Tideland/actions/runs/51975705441) completed with failure: Tech Tree QA failed in this separate run. Historical Archive Compatibility and Legacy v0.16 Rock Parity were skipped by that PR run, so they are not counted as passed there.
- Full Release QA [#504](https://github.com/rsvora-bit/Tideland/actions/runs/51975801813) was manually dispatched on exact SHA `a9ded780cd2bd72c4438d1248cd8f7db95944ce8`. Quick CI, production and QA builds, website, production QA-bridge check, Save Lifecycle, World, Development Island, Interface, CP06, Legacy Rock Parity, CP03/CP05, Geometry/Collision, Tree Culling, Tech Tree (49 assertions), historical archive compatibility, and material shards 1, 2, 4, 5 and 6 completed successfully. Material shard 3/6 failed once on a Playwright click of the visible/enabled DAYLIGHT control after click completion, while waiting for a scheduled navigation. A targeted rerun was requested but remained in progress without a result at report finalization. It is not counted as passed. No assertion was weakened and no gameplay change was made.

## Independent audit fixes after the playtest

The audit fixes are prepared on top of `3081262554280903d23cc0ac622f17971d81ffd0` on `dev/v0.20.0-world-survival-overhaul`.

- `src/survival/power.ts`: battery flow is water-filled across banks, capped per bank by the remaining charge/discharge energy for this tick and by the existing 60 W bank flow. Saturated or depleted banks no longer lose a share that another bank can accept. Regression tests cover two banks with different charge levels while charging and discharging.
- `src/survival/economy.ts`: `insertItem` returns the uninserted remainder. POI salvage accounting now adds `requested - remainder`, so a successfully inserted component does not spuriously trigger a second fallback stack. Tests cover ordinary salvage, a full inventory and the guaranteed fallback.
- `src/diagnostics/DebugView.ts`: socket markers reuse one geometry/material pair across rebuilds. Debug line attributes are reused when the buffer shape matches, and replaced geometries/materials have explicit disposal. Structure pose changes now invalidate socket markers. Unit tests check reuse, rebuilds and idempotent disposal. The app has no general `GameApp.dispose()` lifecycle entry point, so `DebugView.dispose()` is available for owners that do have a teardown boundary. No shared gameplay material or geometry is disposed here.

Local verification on the current source tree:

- Targeted suites: 3 files, 78 tests passed.
- Full Vitest: 274 test files passed, 1,899 tests passed and 1 test skipped (1,900 total).
- `npx.cmd tsc --noEmit`: passed.
- `npm.cmd run build`: passed. Existing non-blocking warnings remain for the runtime-resolved `coast.webp` URL and the approximately 5.4 MB minified main chunk.
- `git diff --check`: passed.

CI timeout investigation remains open. The material shard 3 failure came from an in-page DAYLIGHT button. Its handler only sets Development Island simulation time and does not request navigation. The failing run log was unavailable while its job was still in progress, and the long material shard has not been reproduced locally. No Playwright timeout was raised and no assertion was weakened. The wetness failure evidence in #501 shows only 3.8 game seconds advancing during 120 wall seconds in the headless runner (83 rendered frames, empty browser-error list, weather soak 0.029). That indicates the test did not reach its state within the available simulated progression, but does not yet establish whether this is solely runner pacing or a gameplay defect. Neither timeout is counted as a pass. Full Release QA #504 is still on the previous documentation SHA and its shard 3/6 rerun remains in progress. A release QA result for the audited fix candidate is therefore not yet available.
## Evidence files

Artifacts are outside Git at `T:\Tideland-qa\v020-final-f15b375-20261226`:

- `benchmark-quick.json`, `benchmark-cinematic.json`, `benchmark-grand.json` — built-in exports.
- `frame-intervals-cinematic.json`, `frame-intervals-grand.json` — raw RAF observer data and derived p50/p95/p99/long intervals.
- `results-quick.png`, `results-cinematic.png`, `results-grand.png` — real in-game results screens.
- `production-menu-preflight.png`, `settings-benchmark-config.png`, `benchmark-environment.json`, `production-preflight.json`, `production-build.log`, `release-metadata.log`.
- `harness-error-after-valid-quick.json` records the post-export Quick collector issue. `benchmark-errors.json` records that Cinematic and Grand completed without browser errors.

## Verdict

**NOT READY for release approval.** The source fixes pass the complete local unit suite, TypeScript and production build. Full Release QA #504 is still running against the previous documentation SHA, with material shard 3/6 not yet resolved. The wetness timeout from #501 also remains unexplained. Migration against owner-provided copies of old personal saves is unavailable. The three local benchmark routes and targeted BatteryBank checks passed. This report does not authorize merging, tagging, publishing, or deployment.
