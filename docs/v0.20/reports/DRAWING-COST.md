# Drawing cost: draw calls and ground (G2)

Measured on 2026-12-25 on a Mac with Apple M5 (Chrome, Metal, High, 1280×720, seed 731942, first view), old and new build in turns, nothing else running. Windows is not measured.

| | Before (`5efd143f`), 2 runs | Crates and barrels together, one screen pass less, 2 runs | With ground tiles as well, 2 runs | Limit |
| --- | --- | --- | --- | --- |
| GPU p50 | 11.62, 11.65 ms | 11.70, 11.46 ms | **10.18, 10.36 ms** | 11.5 ms |
| GPU p95 | 14.25, 13.51 ms | 13.14, 13.47 ms | **11.88, 11.43 ms** | 14.5 ms |
| Draw calls | 550 | 391 | **442** | 550 |
| Triangles | 2.58 M | 2.51 M | **2.42 M** | 2.6 M |

## Menu ready

Limit 5.5 s. Same machine and check, one run after another:

| Build | Seconds |
| --- | --- |
| before | 5.83, 6.65 |
| with the drawing changes | 6.31, 6.70, 6.28, 6.63 |
| remembered noise slopes, rim-only rock seating | 5.64, 6.01 |
| fallback ground painted only when needed | **5.15**, 5.61 |
| fewer road cells searched | **5.29**, 5.69, 5.89 |

The whole check passed in two of the last five runs; the others missed only this limit. So the menu is about 0.8 s faster and stands at the edge, not safely inside. The largest parts left: the collision mesh of the island (about 0.5 s), compiling shaders (0.45 s), terrain heights (0.4 s).

The generated worlds did not change: `scripts/qa/world/same-world.mjs` finds the same nodes, rocks, places, roads, barrels, stations, heights and biomes in both builds for three seeds. `scripts/qa/rendering/fallback-ground-qa.mjs` starts the game without its ground textures and finds the painted ground.

## What changed

1. **Equal models drawn together** (`src/rendering/repeatedProps.ts`). 18 supply crates and 11 rain barrels in view cost four calls each. Now each part costs one call for all of them; chests in a base profit too. The placed models stay owners of place, animation, visibility and hits.
2. **One screen pass less.** Grading was a pass of its own before the output pass; it is now written into it. No saving can be read from the times: it is inside the spread.
3. **Ground in tiles of 64 cells.** The code existed since v0.18 as an experiment that was not promoted. One mesh of the island is painted in the order of its triangles, so hills behind hills are painted as well. Tiles are drawn from front to back. In a direct comparison: one mesh 11.40 and 11.80 ms, tiles of 128 cells 10.58 and 10.62 ms, tiles of 64 cells 10.01 and 10.17 ms.

The dense forest was read back frame by frame: 9.42 ms before, 8.80 ms after (one run each).

## Same picture

`scripts/qa/rendering/same-picture.mjs` compares both builds in ten views: day, dusk, night, both other styles, crates and barrels. Leaves move with the wind, so mean colours of blocks are compared: the change (0.1 to 1.9 of 255) is of the size of the difference between two pictures of the same build (0.6 to 1.6). The pictures were looked at in pairs as well.

## Tools

- `scripts/qa/rendering/draw-census.mjs`: what each draw call of a frame is spent on.
- `scripts/qa/rendering/load-profile.mjs`: processor time by function until the menu is ready.
- `scripts/qa/rendering/cost-parts.mjs`: time of a frame with one part left out at a time.
- `?qa-terrain-tiles=off` in a QA build draws the ground as one mesh again; `terrain-tiling-qa.mjs` uses it for its original.
