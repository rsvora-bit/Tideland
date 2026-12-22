# Visual catalogue pass — 2026-12-22

Task: check every model and material, make a before/after catalogue, replace what still looked old, and remove old files
after checking dependencies, saves and fallbacks. Result list: [visual catalogue](../../VISUAL-CATALOGUE.md).
Base `ef19cbcc`. Branch `transfer/claude-v019-final-integration`. Not merged into dev. No CI and no RTX 5060 run.

## How it works now

- `src/rendering/nature/sceneryDetail.ts` and `environment.useAuthoredScenery` swap geometry and material of existing
  instances. Seeds, positions, counts, nodes and colliders do not change.
- Trunks take bark by species from `v4SurfaceLibrary.barks()`. If the bark is missing the former tinted bark is used.
- `held_tools_v4.glb` is built by `tools/world-art/build-hand-tools.mjs` from the project's own item models. The revolver
  is modelled in that script. The approved grips, clips and sockets are the same.
- The CP03 `*_proto.glb` files load only in test builds. Production contains none.
- The old wreck files load only in worlds that still have the old wreck (revision 6 and older, Development Island).

## Checks (Apple M5, Chrome, Metal)

| Check | Result |
| --- | --- |
| Unit tests | 1209 of 1209 |
| `scene-inventory-qa` | 267 drawn surfaces, 15 station kinds, none outside the current set |
| `scenery-fallbacks-qa` | normal world, then without scenery, bark or tool files: same object counts, warning shown, no page error |
| Saves from `ef19cbcc` (revisions 7 and 6) and from v0.16 continued in this build | same seed, revision, inventory, stations and every node position (3,433 / 2,033 / 2,033 nodes) |
| Rock parity against v0.16, seeds 731942 and 314159 | 17 passed |
| rock-collision, shipwreck-collision, tree-culling, landmark-sites, world-overhaul | passed |
| harvesting-feedback, ranged, firearm, combat, death-respawn, salvage-recycler | passed |
| playtest-hotfix, startup-flow, cp02-lifecycle, player-experience-polish | passed |
| Production assets | 445 files, 94.48 MiB, identical to the sources |
| Production build | no QA bridge, no `*_proto` file, no console error |
| Quick benchmark | 60.0 FPS average, 56.6 in the slowest 1 %, longest frame 33 ms |
| Cinematic benchmark | 60.0 FPS average, 58.0 in the slowest 1 %, longest frame 33 ms |

M5 startup profile, High. The older build ran second, on a warmer machine, so read this as "not slower", not as a gain.

| | Before `ef19cbcc` | Now |
| --- | --- | --- |
| Draw calls / triangles | 459 / 2,214,181 | 456 / 2,141,949 |
| GPU p50, cold / warm / warm | 12.43 / 11.75 / 12.27 ms | 11.15 / 10.44 / 12.06 ms |
| GPU p95, cold / warm / warm | 15.42 / 16.37 / 15.59 ms | 13.09 / 14.40 / 14.42 ms |
| Menu ready | 6.2 / 5.8 / 6.0 s | 4.8 / 5.1 / 5.6 s |

**The p95 limit of 12.5 ms fails in all runs, before and now.** One warm run also misses p50 (11.5 ms) and menu time
(5.5 s). 

Update: Roman then approved 14.5 ms as a preliminary p95 limit for High on M5, with 12.5 ms kept as a reference. Five new runs on `6583868383171b6968f59091dbe76d7b4a295953` passed 17/17. Reasons and numbers: [M5 budget](../../performance/CP02-M5-PERFORMANCE-BUDGET.md).

## Changed checks

- `verify-world-art-production-assets.mjs` expects 30 V4 models (new hand tools) and that `models-v4/ore_*` is not shipped.
- `ci-routing.mjs` watches the icon folders in use instead of the removed `assets/icons`.
- No existing test was changed.

## Limits

- The dropped revolver and its icon keep the earlier shape.
- Landmarks in older worlds keep their old shapes; small fittings there are plain colours.
- `world-art-qa.mjs` still cannot run: its fixture `v090-save.json` is missing from the repository.
