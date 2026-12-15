# CP04 — repeated terrain variant measurements

Status: exact-SHA visual/parity QA passed; performance result is **inconclusive**, so the original renderer remains the default.

## Method

- Exact QA build and source commit: `a656b70cf808c0d3ce5121deb20402837bba9321`.
- Browser: Chrome 153 on Apple M5; renderer reported `ANGLE (Apple, ANGLE Metal Renderer: Apple M5, Unspecified Version)`.
- Viewport 1280×720, DPR 1, seed 731942, world revision 6, clear weather, noon, same three fixed camera routes, graphics preset and in-game VSync setting (`false`). Browser RAF can still be display-limited.
- Compared original terrain with 64 m, 128 m and 256 m tiles. Each variant ran center, forest-edge and coast; each route captured three independent 3 s RAF/GPU windows.
- Strict assertions passed for exact QA build identity, terrain mesh counts, camera position/quaternion/FOV, world/tree identity and LOD, wildlife identity/home, non-terrain object path/material/collider representation, weather/time/settings, renderer counts, and zero browser page/console errors.
- GPU percentiles are reported only when all three timer windows have at least 30 samples and zero dropped/disjoint queries. Most windows dropped queries, so their GPU p50/p95 values are intentionally `null`. The three valid candidate GPU windows are unmatched because original coast GPU windows also dropped queries; they do not support an A/B GPU conclusion.

## Results

`requestAnimationFrame` averages are scheduling measurements, not presented FPS or GPU time. Results were mixed: 64 m was slightly higher in the center but lower at forest-edge and refresh-capped at the coast; 128 m and 256 m were lower in these samples. RAF results are not sufficient to recommend a renderer change.

| Variant | Route | RAF avg | RAF p95 | 1% low | Draw calls | Rendered triangles | GPU p50/p95 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| Original | Center | 51.38 | 33.40 ms | 29.94 | 248 | 1,534,514 | Invalid: dropped queries |
| Original | Forest-edge | 44.33 | 33.40 ms | 19.98 | 213 | 1,487,156 | Invalid: dropped queries |
| Original | Coast | 60.00 | 17.60 ms | 56.18 | 453 | 2,235,988 | Invalid: dropped queries |
| 64 m | Center | 54.70 | 33.30 ms | 29.54 | 278 | 1,271,858 | Invalid: dropped queries |
| 64 m | Forest-edge | 42.78 | 33.80 ms | 29.11 | 229 | 1,112,884 | Invalid: dropped queries |
| 64 m | Coast | 60.00 | 17.50 ms | 56.82 | 504 | 2,152,756 | 7.092 / 8.503 ms* |
| 128 m | Center | 42.34 | 34.20 ms | 29.15 | 257 | 1,344,050 | Invalid: dropped queries |
| 128 m | Forest-edge | 33.30 | 34.30 ms | 19.84 | 218 | 1,165,620 | Invalid: dropped queries |
| 128 m | Coast | 49.41 | 33.40 ms | 29.20 | 467 | 2,209,076 | 8.427 / 10.493 ms* |
| 256 m | Center | 35.08 | 50.00 ms | 19.96 | 251 | 1,534,514 | Invalid: dropped queries |
| 256 m | Forest-edge | 30.67 | 50.10 ms | 19.84 | 215 | 1,356,084 | Invalid: dropped queries |
| 256 m | Coast | 50.72 | 33.40 ms | 29.81 | 456 | 2,235,988 | 8.791 / 10.227 ms* |

`*` Candidate timer windows passed their per-window validity checks, but the original coast baseline was invalid. These are isolated samples, not matched deltas.

## Evidence and limits

- Structured data and raw windows: `outputs/day-sprint/2026-12-15/cp04-repeated-m5-a656b70/terrain-tiling-qa.json`.
- 12 real game captures: same directory, `original|64|128|256` × `center|forest-edge|coast` PNGs.
- Contact sheet: `outputs/day-sprint/2026-12-15/cp04-repeated-m5-a656b70/terrain-contact-sheet.png`.
- Browser/server output: `/tmp/tideland-cp04-exact-a656b70-vite.log`.
- No default change is justified. The measurements do not establish an overall FPS improvement; GPU-query saturation should be fixed or independently instrumented before using GPU percentiles for selection.

## Next step

Keep original terrain rendering as default. If CP04 is revisited, correct the GPU timer sampling/queue validity issue and repeat the same exact-SHA matched routes. Do not compare these numbers directly to another machine or to RAF “FPS”.
