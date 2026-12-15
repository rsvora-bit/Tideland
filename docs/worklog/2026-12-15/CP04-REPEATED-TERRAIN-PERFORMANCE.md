# CP04 — repeated terrain variant measurements

Status: exact-SHA visual/parity QA passed. A second matched Apple M5 / Metal run produced valid GPU timing windows for all 12 variant/route pairs. The tiled variants did not show a consistent performance benefit, so the original renderer remains the default.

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
- No default change is justified from this first run; most GPU windows were invalidated by dropped queries.

## Next step

Keep original terrain rendering as default. The lower-rate rerun below resolved the dropped-query problem for the complete matrix; its results are still specific to this Mac, route and settings and do not justify a default change. Do not compare these numbers directly to another machine or to RAF “FPS”.

## Lower-rate M5 rerun

- Exact QA build: `7d2caeb44081b4bfb65c7328ea37b7baab3bfa10`; Chrome headed on Apple M5 / ANGLE Metal, 1280×720, DPR 1, seed `731942`, revision 6, clear noon, VSync setting off, identical fixed routes. All 12 strict parity checks passed.
- Method change: GPU timer query cadence reduced from every 4 to every 16 rendered frames; three 8 s windows per route. The existing per-window requirement of at least 30 samples and zero dropped/disjoint queries remains unchanged.
- Result: all 36 GPU measurement windows were valid with zero dropped/disjoint queries. This validates the capture method; it does not mean GPU load improved.

| Variant | Route | GPU p50 / p95 (ms) | RAF average / 1% low | Draw calls | Rendered triangles |
| --- | --- | ---: | ---: | ---: | ---: |
| Original | Center | 6.004 / 7.372 | 45.26 / 28.33 | 248 | 1,534,514 |
| 64 m | Center | 7.666 / 10.067 | 33.68 / 19.32 | 278 | 1,271,858 |
| 128 m | Center | 7.473 / 9.259 | 35.02 / 19.23 | 257 | 1,344,050 |
| 256 m | Center | 7.502 / 8.817 | 35.43 / 19.29 | 251 | 1,534,514 |
| Original | Forest-edge | 7.092 / 8.262 | 34.91 / 19.24 | 213 | 1,487,156 |
| 64 m | Forest-edge | 8.829 / 10.356 | 28.44 / 19.27 | 229 | 1,112,884 |
| 128 m | Forest-edge | 8.219 / 10.226 | 30.06 / 19.47 | 218 | 1,165,620 |
| 256 m | Forest-edge | 8.390 / 9.950 | 29.06 / 14.70 | 215 | 1,356,084 |
| Original | Coast | 8.933 / 10.934 | 48.75 / 28.33 | 453 | 2,235,988 |
| 64 m | Coast | 8.891 / 11.238 | 44.79 / 28.31 | 504 | 2,152,756 |
| 128 m | Coast | 8.961 / 10.805 | 48.76 / 28.33 | 467 | 2,209,076 |
| 256 m | Coast | 9.214 / 11.231 | 46.16 / 28.31 | 456 | 2,235,988 |

Across center and forest-edge, candidate GPU p50/p95 were higher than Original; coast p50 was close to Original but candidates made more draw calls. RAF scheduling was mixed/refresh-capped and is reported only as browser animation-frame timing. No candidate is recommended from these results.

- Evidence JSON and raw windows: `outputs/day-sprint/2026-12-15/cp04-repeated-m5-lower-rate-16/terrain-tiling-qa.json`; matched screenshots are in the same folder.
- QA build: `VITE_TIDELAND_QA=1 npm run build`; exact SHA verification, Metal renderer assertion, camera/world parity and zero browser errors passed.
