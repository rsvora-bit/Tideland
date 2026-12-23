# v0.19.0 final integration

Branch `dev/v0.19.0-player-experience`, unpublished. Machine: Apple M5, 60 Hz display, Chrome with ANGLE Metal. Nothing here was measured on the RTX 5060; that part is prepared in the [Windows handover](../2026-12-22/WINDOWS-TEST-HANDOVER.md).

## What was added after `3481b0f8`

| Commit | Content |
| --- | --- |
| `d90b7e2d` | Console keeps the game running, honest FPS from spare frames, translated loading steps |
| `f1bb2603` | Tree crowns stay green against the sun; tool for the v0.18 / v0.19 pictures |
| `c65fe16c` | Shader styles in Settings, warm sunset repaired |
| `f2ae516b` | Next-Level sky, water, rain and puddles in the styles; rain grid and missing distant rocks repaired; KTX2 fallback suite |
| later | Gallery, documents and QA tools only; no change in `src/` |

## Shader styles

- Own production path (`src/rendering/shaderStyle.ts`). The prototype used hooks that work only on the Development Island; none of them is used. `shader-style-production-qa` plays the build without QA hooks on the main island, compares the pictures and restarts the page.
- The research branch changed the old terrain material, which new v0.19 worlds no longer draw. Puddles and relief are in the landscape ground material instead.
- Not taken: Atmospheric Storm, WebGPU, AgX tone mapping, the 16-sample dithered rays. The rays here use scene depth at one third of the picture size.
- Low and Medium draw without post-processing, so light shafts and colour finishing need High or Ultra.

Cost of one picture on M5, 1920×1080, High, full clock (`shader-style-cost.mjs`), in ms:

| Place | Original | Cinematic Coast | Vibrant Survival |
| --- | --- | --- | --- |
| Forest at sunrise | 11.15 | 12.00 | 12.00 |
| Wetland in the morning | 10.05 | 10.80 | 10.90 |
| Coast in the evening | 9.35 | 9.90 | 9.95 |
| Meadow at noon | 12.40 | 12.65 | 12.60 |
| Storm at sea | 9.60 | 10.00 | 9.90 |
| Clear night | 12.60 | 12.80 | 12.85 |

Sprinting and turning with VSync on, three places, all styles: frame time p50 16.7 ms, p95 and p99 at most 16.8 ms, no frame over 25 ms. The GPU timer reads 26.9–28.9 ms p95 in every style, Original included. At 60 Hz the M5 lowers its clock between frames, so this value cannot be compared with the 14.5 ms limit.

## Audit status

Source: Gemini's *Předvydávací audit Tideland v0.19* and Roman's list. Every point was checked against the code.

| Point | Status | Evidence |
| --- | --- | --- |
| F10 console over the pause menu, focus, Escape (TL-02) | Fixed | `playtest-hotfix-qa` console part, 19 checks |
| Untranslated loading step (TL-01) | Fixed | `d90b7e2d` |
| QA pictures do not match their scene (TL-03) | Fixed | `scripts/qa/visual/settle.mjs` waits for loading and a still picture; camera and weather are asserted |
| Development Island picture | @DEVISLAND |
| `terrain-tiling-qa`: different objects in equal views | Fixed | Distant rocks were selected again only after a larger turn (`islandLandforms.ts`); unit test and full run |
| Clearing benchmark 1.374987 against 1.5 | Fixed before | All scenes have at least 1.55; benchmark route tests |
| Zero intervals and absurd maximum FPS | Fixed | `d90b7e2d` |
| `fps-basis-qa` on Windows | Fixed in code, not verified on Windows | Portable start; 168 checks on macOS |
| Night torch without a flame (TL-04) | Works | Starts unlit, right mouse button; `torch-qa` |
| Felling looks wrong (TL-05) | Works | The audit picture used another tool; felling suites |
| Empty hands, old tools (TL-06) | Works | The QA build shows old hands without `?viewmodel=production`; players get the new ones |
| KTX2 only in the preview (TL-07) | Works | `ktx2-fallback-qa`: ASTC loaded on M5, missing files and unsupported cards fall back to WebP with the same picture |
| Tiling of sand and ground (TL-08) | Not confirmed | No clear repetition close up or from 150 m; hexagon tiling is on the roadmap |
| Water repeats from above | Fixed in the new styles | Turned wave octaves; Original keeps its water |
| Cold start (TL-09), p95 (TL-10) | Partly open | Shaders are linked while loading; M5 High is near its preliminary limit |
| Weak difference between times and weathers (TL-11) | Fixed | Sunset repair and the styles; [gallery](../../V0.19-GALLERY.md) |
| Combined post-processing (TL-12) and TL-14 to TL-24 | Roadmap | [Roadmap](../../ROADMAP-WEB.md) |
| Better water (TL-15) | Fixed in the new styles | [Gallery](../../V0.19-GALLERY.md#shader-styles) |
| Silver leaves against the sun, rain grid | Fixed | `f1bb2603`, `f2ae516b` |

## v0.18 and v0.19 pictures

- v0.18.0 is `fc9b003e4ceab996e33f5c509e1cdb6036b8a124` (tag `v0.18.0`), built from its own worktree.
- A v0.18 save opened in v0.19 has the same land, 2,033 resources and locations, so those pairs match exactly.
- New worlds differ on purpose: of 3,534 compared land points only 95 have the same height; the median difference is 1.51 m, the largest 26.6 m. Those pairs are labelled as matching subject only.
- [Gallery](../../V0.19-GALLERY.md) with 117 pairs, 19 style strips and metadata. Full-size originals stay outside Git (214 pictures and more in `test-results/compare/originals` and `test-results/styles-final` of the integration worktree).

## Results

@RESULTS

## Branches

Before any deletion all refs were saved in a verified Git bundle (753 MB, SHA-256 `e34933af23855be9f166f30d6f7950b58fd71d0c8028d5643720230114902a0f`), kept outside Git. Unique commits of four branches were joined to the history with a merge that keeps the files of the development branch, so they stay reachable:

| Branch | Last commit | What happened to its content |
| --- | --- | --- |
| `research/gemini-v019-3481b0f8` | `71bad896` | Audit package; read it with `git show 71bad896:<path>` |
| `research/antigravity-next-level-shaders` | `f2df7a2e` | Chosen effects rewritten for production; Atmospheric Storm and WebGPU stay here as research |
| `research/antigravity-v019-visual-prototypes` | `bb8b3ab5` | Contained in the branch above |
| `transfer/claude-v019-player-polish` | `9bfc71b2` | Code integrated earlier as `5422e101`, `e16d8a82`, `b65bf1f2`, `f7237f73` |
| `transfer/antigravity-v019-atmosphere-final` | `8da53f82` | Integrated earlier as `8a136c38` |
| `transfer/claude-v019-final-integration`, `transfer/claude-v019-world-art`, `transfer/antigravity-v019-world-visuals`, `codex/v0.19-antigravity-prep` | `3481b0f8`, `52b62fdc`, `72d3bea3`, `eab9e6ca` | Fully contained |

@BRANCHES
