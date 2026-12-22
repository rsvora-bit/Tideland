# Gemini audit against the v0.19 candidate

Date: 2026-12-22. [Gemini audit](https://docs.google.com/document/d/1Z9uTOpNlU_0CiO225oL-xE0HlnySNx4kCx3JK0Epzt8/edit). It reviewed `98a5f321`. This comparison starts from `a1bcb672` and includes the fix `da7bae89`. Measured on an Apple M5, ANGLE Metal, seed 731942.

Status: **Resolved** = checked in the current game. **Confirmed** = still true. **Unverified** = nobody has checked it yet.

## Findings

| Gemini finding | Status | Evidence |
| --- | --- | --- |
| Texture budget at risk without KTX2 (P0-1) | Resolved | 33,444,280 of 33,554,432 B, 17/17 budgets on M5. Only 0.3% is left |
| Production uses no KTX2 (P0-1) | Confirmed, roadmap | 0 KTX2 downloads in a play session. All textures in game take about 99.8 MB on the GPU, including render targets |
| QA bridge in production (P0-2) | Resolved | QA hooks not found in the production build |
| Old saves (P0-2) | Resolved | v0.9.0 and v0.9.1 saves load, save and reload |
| CI and an RTX run on the exact commit (P0-2) | Unverified | Neither has run |
| Unused files in the download (P1-3) | Confirmed, roadmap | About 499 of 540 MB was not loaded in one session, 432.8 MB of it Development Island. One session does not prove a file is unused |
| Landmarks have no production models (P1-4) | Confirmed, roadmap | The eight landmarks are procedural geometry with V4 textures. Harbour, scrapyard and warehouse models exist in `assets-qa/env-art/models-ind/`, but only for QA: no live collision, and they do not match the landmark layouts |
| Grass, shrubs and ground plants are old art (P1-4) | Resolved | `89ec0c22` |
| Snow, marsh and dry ground materials (P1-4) | Resolved | The production ground shader has 12 layers, including snow, mud, dry grass, soil, alpine and scree |
| One 4.1 MB script (P1-5) | Confirmed, roadmap | 4,137,948 B, 1,402,603 B gzipped. The menu is ready in about 3 s, limit 5.5 s |
| Hammer menu in English (P1-6) | Resolved | The source is English and the panel translates it on screen |
| Messages and crosshair names in English (P1-6) | Resolved | Crosshair names: `2173b830`. All 53 item names are Czech. A script flagged 35 more messages. Most are translated where they are shown; the reasons for a refused building piece and three Testing Mode notices were added, with a test |
| Held items missing models (P2-7) | Resolved | All 53 items: approved tools, 23 V4 sets, 22 items held in bare hands by design |
| Dropped items are a grey bag (P2-7) | Resolved, part open | 42 of 53 have a model. Eleven placeable stations still drop as a bag: roadmap |
| Hands over the HUD at a narrow field of view (P2-7) | Resolved | Eight items photographed at hand view 40°, the narrowest setting: the HUD is drawn over the hands and stays readable |
| Trees in water (P2-8) | Resolved for seed 731942 | 0 of 1,500; the lowest stands at 4.00 m |
| Floating rocks (P2-8) | Resolved | Seated in the terrain, tested |
| Compass jumps at north (P2-8) | Resolved | Shortest-arc turn, unit tested |
| Escape and mouse capture (P2-8) | Unverified on Windows | Passes in the Mac suites |
| Puddle reflections, rain on the CPU (P2-9) | Confirmed, roadmap | New work, not a defect |

## Detail levels in motion

- Tree change at 60–75 m and rock change at 85 m: no visible jump in paired screenshots.
- Running for 2 × 14 s: frame p95 17.5 ms, longest 18.9 ms, none over 33 ms. This is the 60 Hz display limit on M5, not a Windows result.
- **New defect, fixed in `da7bae89`:** pines and birches lost their leaves from about 75 m, and the top tuft of a spruce floated above the tree. Gemini did not report it. Leaves now keep their cover at every distance, with the same texture memory. Checked in screenshots from 14 to 150 m.

The audit also suggests merging and deleting branches. That was not done; it is the owner's decision.

## Checks

1,104 unit tests and type checking pass. All 43 browser suites passed on `da7bae89`; the Czech texts were added after that. Save format, world generation and collision are unchanged.

World-art, interface, settings and building-grade suites passed again on `72a4e081`.

M5 budgets, old and new version measured alternately with cooling pauses, 12 runs each:

| Version | Runs within all 17 budgets | GPU p50, mean | GPU p95, mean | GPU p95, worst |
| --- | --- | --- | --- | --- |
| `a1bcb672` | 11 of 12 | 8.52 ms | 11.05 ms | 12.79 ms |
| `72a4e081` | 11 of 12 | 8.71 ms | 11.38 ms | 12.87 ms |

The p95 limit is 12.5 ms. Both versions exceed it now and then, more often on a warm machine: a series right after the test run had 2 of 6 runs over, up to 13.46 ms. Texture memory is unchanged at 33,444,280 B. The limit was not relaxed.
