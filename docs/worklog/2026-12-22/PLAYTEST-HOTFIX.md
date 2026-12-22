# v0.19.0 — playtest hotfix and visual polish

Follows Roman's Windows playtest (RTX 5060, Chrome) of candidate `a1bcb672`. Branch `transfer/claude-v019-final-integration`. Nothing here is released; `dev`, `main` and tags are unchanged.

## Blocking findings

| Finding | Cause | Fix |
| --- | --- | --- |
| Invisible barriers at trees | Colliders still followed the older tree models, not the V4 trunks | Colliders and harvest rays follow the V4 trunk by species and scale |
| Main island did not open | State from an earlier session (Development Island or test world) blocked the next world | World entry resets that state |
| Benchmarks returned to the menu / INVALID | Losing focus once ended the whole run | The scene is measured again after focus returns; repeated loss still ends as INVALID with the reason |
| Console | Placement and lifetime | Bottom edge, Close button, F1 and Escape, closes on entering a world, focus returns to the game |

What took focus away on Roman's computer could not be reproduced here. The retest there decides whether the benchmark finding is closed.

## Visual and world changes

See [CHANGELOG](../../../CHANGELOG.md). Main sources: `oreVisuals.ts`, `surfaceMark.ts`, `campProps.ts`, `nearGrass.ts`, `SunGlare.ts`, `AmbientBirds.ts`, `LivingArt.ts`, `benchmark/scenery.ts`, `world/climate.ts`, `world/landing.ts`, `world/seed.ts`. Commands: [CONSOLE-COMMANDS](../../CONSOLE-COMMANDS.md). Larger ideas went to the roadmap section "After v0.19".

## Performance on Apple M5

`scripts/m5-startup-benchmark.mjs`, High, 1280 × 720, seed 731942, ANGLE Metal. The budgets were not changed.

The first measurement of this round (`cb2d5e47`) failed two budgets: scene textures 35,191,904 B against 33,554,432 B, and GPU p95 up to 13.56 ms against 12.5 ms.

- Textures: the barrel stones loaded their own texture pair. They now use the world rock surface: 33,444,280 B.
- GPU: detailed grass covered whole 64 m chunks and received shadows that the rest of the meadow does not. It now covers an 11 m circle, tuft by tuft, without those shadows.

Three cold runs of each build, alternating, with a 90 s rest before every run (`test-results/m5-rest-*/summary.json`):

| Build | GPU p50 ms | GPU p95 ms | Draws | Triangles | Budgets |
| --- | --- | --- | --- | --- | --- |
| `c01606d2` (this candidate) | 10.13 / 9.83 / 9.82 | 11.91 / 11.06 / 11.37 | 490 | 1,613,256 | 17/17 in each run |
| `32f01010` (before the hotfix) | 9.09 / 9.20 / 8.09 | 10.78 / 11.49 / 11.52 | 538 | 1,495,108 | 17/17 in each run |

The older build was compiled from an archive, so its summary carries the SHA of the repository HEAD at that time (`cb2d5e47`).

The new visuals cost GPU time and the margin is smaller than before. When runs follow each other without a rest, the machine warms up and p95 exceeds 12.5 ms: 12.57 ms in one of five runs before commit, then 13.39, 14.32 and 16.02 ms in the last series. The older build exceeded it in the same series too (13.65 and 12.64 ms).

## Checks

Run on `c01606d2`; later commits change documents only.

- Unit tests: 1,141 of 1,141 in 165 files. `tsc --noEmit`: no errors.
- All 43 browser suites ended with exit code 0.
- Playtest scenarios (`playtest-hotfix-qa`): trees, entry, console, testmode, ores and benchmark pass.
- `benchmark-qa` 8 checks, `development-geometry-qa` 4. Development Island scopes `gallery` 65 and `rendering` 84.
- v0.16 rock and cliff parity: pass on seeds 731942 and 314159.

## Test changes to review

- `benchmark-qa`: route 3.0.0 with new scene ids; terrain clearance limit 3.5 m → 1.5 m, because the new cameras fly lower.
- `development-island-qa`: closing F1 now returns pointer lock without a click, as requested.
- `verify-release-metadata`: accepts one leading "Unreleased" section for the next version.
- QA hook `world().spawn` returns the landing point, where a new player now starts.

## Known limits

- Development Island QA scopes `world` (34-candidate preview) and `vegetation` (shrub-01) fail the same way on `a1bcb672`. They predate this work.
- `scavenger-qa` failed once in four runs on random worlds ("Defeated guard rewards…"). The cause was not found.
- Over a deep crevice the ore cross can span two surfaces.
- No CI run and no RTX 5060 measurement belong to this candidate yet.
- Commit `c1af6df6` contains six screenshots by mistake. `a9f00077` removes them; history was not rewritten.
