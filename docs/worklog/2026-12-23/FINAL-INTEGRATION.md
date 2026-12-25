# v0.19.0 final integration

> A later hotfix followed. For the current state see the [final log of 2026-12-24](../2026-12-24/FINAL-HOTFIX.md).

Branch `dev/v0.19.0-player-experience`, unpublished. Machine: Apple M5, 60 Hz display, Chrome with ANGLE Metal. Nothing here was measured on the RTX 5060; that part is prepared in the [Windows handover](../2026-12-22/WINDOWS-TEST-HANDOVER.md).

## What was added after `3481b0f8`

| Commit | Content |
| --- | --- |
| `d90b7e2d` | Console keeps the game running, honest FPS from spare frames, translated loading steps |
| `f1bb2603` | Tree crowns stay green against the sun; tool for the v0.18 / v0.19 pictures |
| `c65fe16c` | Shader styles in Settings, warm sunset repaired |
| `f2ae516b` | Next-Level sky, water, rain and puddles in the styles; rain grid and missing distant rocks repaired; KTX2 fallback suite |
| `46a293fa` and merges | Gallery, documents, QA tools; history of four research branches |
| `fa2bb434` | Lock file: missing Windows and Linux entries of `sharp`; `npm ci` failed with npm 12 |
| `1ee7eda4` | The loading picture no longer fills the graphics card; **last change of the game code** |

## Shader styles

- Own production path (`src/rendering/shaderStyle.ts`). The prototype used hooks that work only on the Development Island; none of them is used. `shader-style-production-qa` plays the build without QA hooks on the main island, compares the pictures and restarts the page.
- The research branch changed the old terrain material, which new v0.19 worlds no longer draw. Puddles and relief are in the landscape ground material instead.
- Not taken: Atmospheric Storm, WebGPU, AgX tone mapping, the 16-sample dithered rays. The rays here use scene depth at one third of the picture size.
- Low and Medium draw without post-processing, so light shafts and colour finishing need High or Ultra.

Cost of one picture on M5, 1920×1080, full clock (`shader-style-cost.mjs`), in ms. Build `fa2bb434`; the game picture is the same in `1ee7eda4`.

| Preset | Place | Original | Cinematic Coast | Vibrant Survival |
| --- | --- | --- | --- | --- |
| High | Forest at sunrise | 11.25 | 11.90 | 11.95 |
| High | Wetland in the morning | 10.15 | 10.70 | 10.75 |
| High | Coast in the evening | 9.20 | 9.80 | 9.80 |
| High | Meadow at noon | 12.20 | 12.50 | 12.50 |
| High | Storm at sea | 9.40 | 9.90 | 9.90 |
| High | Clear night | 12.35 | 12.65 | 12.65 |
| Ultra | Forest at sunrise | 15.75 | 16.65 | 16.55 |
| Ultra | Wetland in the morning | 13.15 | 13.95 | 14.00 |
| Ultra | Coast in the evening | 12.00 | 12.60 | 12.60 |
| Ultra | Meadow at noon | 16.90 | 16.60 | 16.75 |
| Ultra | Storm at sea | 12.15 | 12.60 | 12.65 |
| Ultra | Clear night | 16.90 | 17.35 | 17.20 |

Sprinting and turning with VSync on, three places, all styles: frame time p50 16.7 ms, p95 and p99 at most 16.8 ms, no frame over 25 ms. The GPU timer reads 24.9–27.2 ms p95, with Original between 25.7 and 27.2 and the new styles between 24.9 and 26.2. At 60 Hz the M5 lowers its clock between frames, so this value cannot be compared with the 14.5 ms limit.

## Audit status

Source: Gemini's *Předvydávací audit Tideland v0.19* and Roman's list. Every point was checked against the code.

| Point | Status | Evidence |
| --- | --- | --- |
| F10 console over the pause menu, focus, Escape (TL-02) | Fixed | `playtest-hotfix-qa` console part, 19 checks |
| Untranslated loading step (TL-01) | Fixed | `d90b7e2d` |
| QA pictures do not match their scene (TL-03) | Fixed | `scripts/qa/visual/settle.mjs` waits for loading and a still picture; camera and weather are asserted |
| Development Island pictures | Correct | 13 pictures of all zones and the map match their captions (`gallery.mjs dev`) |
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

Final game code: `1ee7eda4fd6a3ddf40c65c9443c75cb1e56b4315`. Rows marked `f2ae516b` ran on that commit; since then the game code changed only in the drawing rate of the loading picture.

| Check | Commit | Result |
| --- | --- | --- |
| Unit tests, types | `1ee7eda4` | 1,250 of 1,250 in 184 files (without `verify-version-archive.test.mjs`); no type error |
| `npm ci` and build in a fresh clone, npm 12 | content of `fa2bb434` | Pass |
| Production build | `1ee7eda4` | No QA hooks; 445 art files, 94.48 MiB, equal to the source |
| Styles in the production build, main island | `1ee7eda4` | Pass: Original default, picture changes at once, choice returns after a restart |
| Quick benchmark | `1ee7eda4` | Valid; 60.0 FPS, slowest 1 % 59.5, p95 16.7 ms, longest 17 ms |
| Cinematic benchmark | `1ee7eda4` | Valid; 60.0 FPS, slowest 1 % 59.5, p95 16.8 ms, longest 17 ms |
| Console, frame pacing, torch, startup, settings, FPS basis | `1ee7eda4` | 45, 9, 12, 27 checks and `fps-basis-qa` pass |
| M5 budget, High, five cold runs, 960 frames | `1ee7eda4` | GPU p95 14.09, 14.48, 12.73, 13.86, 14.38 ms: all under 14.5. GPU p50 12.06–12.27 ms: **over 11.5**. Menu ready 4.73–5.72 s: **two of five over 5.5** |
| Styles on every preset; KTX2 and both fallbacks | `f8278b25` | 14 checks; pass |
| Old saves: earlier candidate, revision 6, v0.16 | `f8278b25` | Pass, all resources, stations and stacks kept |
| Rock parity with v0.16, two seeds | `f8278b25` | 17 checks |
| `terrain-tiling-qa`, complete run | `f2ae516b` | Pass for the first time |
| Gameplay, player, world, interface, tech tree, collisions | `f2ae516b` | 51 suites pass, see the notes |

Notes on suites that failed first:

- `door-lock-qa` and `raiding-qa` started on a random island and met a slope where a foundation is rightly refused. They now use a fixed island. Checks are unchanged.
- `world-overhaul-qa` measured the map before its first drawn frame; it now waits for it.
- `cp02-lifecycle-qa` and `tech-tree-qa` failed once with two browsers at a time and passed alone. Distant rocks need about 0.1 s after loading to match the view; the first suite can sample inside that time.
- `development-geometry-qa` needs a visible window and passes with it.
- `development-impostor-preview-qa` and `development-impostor-distance-qa` **do not run**: their v0.18 test page does not start. It is a tool for a disabled experiment, not part of the game. Not repaired.

The budget test also uncovered slow loading: without a frame limit the moving picture took the graphics card and the menu was ready after 10–13 s. The cause was already in `3481b0f8`. A build of 2026-12-22 and the repaired one, run in turns, now need the same 4.9–6.2 s.

### CI

GitHub Actions had failed in its first step (`changes`) since at least run 391, before this work: `git diff --check` found spaces at line ends. Run 393 on `bb52b2b8` failed there too. The spaces are removed; no code changed with them. The result for the final commit is in the handover message and in [GitHub Actions](https://github.com/rsvora-bit/Tideland/actions).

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

All branches in this table were removed from GitHub after the push; every commit is reachable from `dev/v0.19.0-player-experience`. To bring one back: `git branch <name> <last commit>`.

Local branches removed on the Mac: `audited-fc62de55`, `cp09-release-candidate`, `dev/v0.16.0-interface`, `dev/v0.17.0-world-overhaul` (fully contained) and `transfer/claude-cp03-weapons` (kept as tag `archive/v019/claude-cp03-weapons`).

**Not removed**, because a worktree on the Mac uses them:

| Local branch | Reason |
| --- | --- |
| `dev/v0.18.0-living-world` | 60 commits that are not in v0.19 history |
| `codex/cp05-integrated-prep`, `codex/cp05-prep` | 16 and 3 commits that are not in v0.19 history |
| `dev/v0.19.0-player-experience` in `Tideland-v018-work` | Behind the remote branch; the folder also has uncommitted `.claude/` and `.mcp.json` |
| `dev/chatgpt-terrain-tiling`, `codex/v0.17-rock-geometry`, `codex/cp04-prep`, `codex/v0.19-antigravity-prep`, `transfer/antigravity-v019-atmosphere-final` | Content is contained; can go once their worktrees are closed |

`main` (`5cc1fd4f`), all release tags and all `archive/` tags are unchanged. Other worktrees were only read.
