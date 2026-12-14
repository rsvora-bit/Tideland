# 09 — Apple M5 benchmark spot check

Status: PASS as repeatable browser-function/per-frame timing evidence; REVIEW REQUIRED for representative performance claims.

- Started: 2026-12-12 08:42 CET
- Completed: 2026-12-12 08:52 CET
- Source/build commit: `58798f92d216b5ea5c337b03ba360bd3f930086a` (documentation-only commit after CP32 code; built application source is `d4c23e7f116fe75e3e06ec2688f97d1881199d23`)
- Result commit: `58798f92d216b5ea5c337b03ba360bd3f930086a` (no code changed by the measurement)

## Conditions and results

Used visible Chrome 158 on the Apple M5 MacBook Air with the application served from the production Vite build at `http://127.0.0.1:4173/`, isolated browser profile, 1920 × 1080 CSS viewport, DPR 1, seed 731942, High preset, render scale 1, and VSync enabled. WebGL reported `ANGLE (Apple, ANGLE Metal Renderer: Apple M5, Unspecified Version)`. The benchmark itself marks this renderer `hardware-unverified`; no GPU timestamp query was used.

All six runs completed all six scenes in the standard protocol length and were marked valid by the application:

| Mode / repeat | Average FPS | 1% low | p95 frame interval | Mean interval |
| --- | ---: | ---: | ---: | ---: |
| Quick 1 | 59.9997 | 53.41 | 18.6 ms | 16.6667 ms |
| Quick 2 | 59.9967 | 53.37 | 18.7 ms | 16.6676 ms |
| Quick 3 | 60.0001 | 53.37 | 18.6 ms | 16.6667 ms |
| Cinematic 1 | 60.0001 | 53.47 | 18.6 ms | 16.6666 ms |
| Cinematic 2 | 60.0012 | 53.44 | 18.5 ms | 16.6663 ms |
| Cinematic 3 | 60.0002 | 53.46 | 18.6 ms | 16.6666 ms |

Each run contained six completed scenes. The cinematic capture logs also retain per-scene FPS, frametime, draw calls, triangle estimates and frame-interval samples. The benchmark estimates triangles/draws from the existing Three.js counters; those values are not GPU timing.

## Interpretation and limits

These are requestAnimationFrame interval measurements, not GPU frametimes. With VSync on, the results cluster around the 60 Hz presentation interval and the app labels the cap “Refresh-capped or unknown”; therefore they establish that the normal-length protocols run to completion on the M5, but do not reveal uncapped headroom or prove a performance gain. The renderer string is evidence that this Chrome context used Apple's ANGLE Metal backend, but the benchmark's persisted hardware class remains `hardware-unverified`. The runs used the normal generated world with Original world materials; they are not a benchmark of the Development Island fern/material candidates. No matched v0.16.0 run with this protocol was made, and no RTX 5060 comparison is claimed.

During follow-up visual QA, the original forest-zone point was found to be at the submerged east shelf; a summit alternative was also rejected because it was in the snow/alpine biome. A separate local correction moved the Development Island forest fixture to dry temperate terrain and verified it with a focused production-browser QA on source code `db00689eb93a3dcf1ac1a43d62ece2d57b0921ad`. A clean production build at report commit `51ea968687e3ae3a6721a564a2d7fdcc0b3e0ebb` produced the matched screenshots at `../../outputs/overnight/2026-12-11/05-vegetation/material-qa/clean-51ea968/`. This does not alter the six benchmark runs or their source SHA. The samples show the model in temperate forest, though surrounding vegetation overlaps the small samples, so owner-quality visual acceptance remains pending.

## Evidence

Raw data and captures are kept outside Git at `../../outputs/overnight/2026-12-11/09-mac-performance/` relative to the repository:

- `mac-m5-benchmark-results.json` — six complete run records and device/settings metadata.
- `quick-1-results.png` through `quick-3-results.png`, `cinematic-1-results.png` through `cinematic-3-results.png` — actual result screens.
- `contact-sheet.png` — labeled overview of all six result screens.
- Fern diagnostic A/B and manifest from the corrected layout: `../../outputs/overnight/2026-12-11/05-vegetation/material-qa/clean-51ea968/fern-02-original.png`, `fern-02-candidate.png`, `contact-sheet.png` and `manifest.json`.

## Next step

Keep these figures out of public release performance claims. First correct/verify the Development Island forest-zone placement, recapture a dry forest A/B, then conduct an uncapped matched baseline/candidate study only after the benchmark protocol's hardware/cap classification is resolved.
