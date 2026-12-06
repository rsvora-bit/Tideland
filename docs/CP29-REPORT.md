# CP29 — Final pre-release QA

**Candidate:** `238a3fd805c5b4589a8c6efb0a7a985016e33d41`
**Branch:** `dev/v0.16.0-interface`
**Date:** 2026-12-06
**Disposition:** **READY WITH WARNINGS**

## Candidate and CI

The candidate SHA and branch were verified locally and against `origin/dev/v0.16.0-interface`. The working tree was clean. GitHub Actions [CI #186](https://github.com/rsvora-bit/Tideland/actions/runs/47673361234) ran on this exact SHA and completed successfully (**5/5 jobs**): `validate`, `archive-build-qa`, `browser-save-qa (save)`, `interface-browser-qa`, and `browser-save-qa (world)`. No CI was rerun for CP29.

## Tech Tree QA

A separate targeted Tech Tree flow ran against the exact candidate in headed Chrome 158.0.8127.108 at 1280×720. It completed **49/49 assertions** with no application console errors. The test exercised field-shirt crafting, Tier I–III research and resource consumption, craft queues, equipment/durability, death, and genuine save/reload persistence of researched and crafted state.

The game canvas in that same browser context reported WebGL 2.0 and:

> ANGLE (NVIDIA, NVIDIA GeForce RTX 5060 (0x00002D05) Direct3D11 vs_5_0 ps_5_0, D3D11)

The WebGL vendor was `Google Inc. (NVIDIA)`. This is hardware-backed NVIDIA/Direct3D 11 output, not SwiftShader or Microsoft WARP. The candidate SHA, URL, user agent, viewport, and renderer details are preserved in [`tech-tree-renderer-context.json`](evidence/cp29/tech-tree-renderer-context.json); assertion output is [`tech-tree-results.json`](evidence/cp29/tech-tree-results.json).

## Controlled v0.15.0 vs v0.16.0 comparison

The comparison used isolated production builds of v0.15.0 (`b71f9836f28b34af47ff12284430cd02542dbb51`) and the candidate. Both ran in the same visible Chrome 158 context on Windows 11 Pro build 26200, Intel Core i5-11400F, NVIDIA RTX 5060 driver `32.0.16.2140`, and a 2560×1440, 165 Hz display. The app content viewport was 2544×1345 at DPR 1 in both runs. Graphics were High, renderScale 1, menu camera motion off, VSync off in game settings and Chrome (`--disable-gpu-vsync --disable-frame-rate-limit`). Both builds reported the same ANGLE/NVIDIA/Direct3D 11 renderer.

The matched scene was the static Coast island preview in the main menu, with seed field `731942` and a stationary camera. Each build had a 15-second warm-up followed by five 15-second measured runs. Order alternated A/B, B/A, A/B, B/A, A/B. The measurement is based on browser `requestAnimationFrame` callback intervals—not GPU timer queries and not a count of physical display scans.

| Build | Mean FPS | Mean p95 frame interval | Mean 1% low | Run-to-run SD / CV |
|---|---:|---:|---:|---:|
| v0.15.0 | 242.12 | 19.28 ms | 45.78 FPS | 4.87 FPS / 2.01% |
| v0.16.0 candidate | 242.41 | 19.28 ms | 45.30 FPS | 4.77 FPS / 1.97% |
| Candidate difference | +0.12% | 0.00% | −1.05% | — |

Although callback throughput exceeded 165 FPS, this does not establish that the monitor presented that many distinct frames. The high p95 intervals and low 1% lows show occasional long frames in both builds.

### Interpretation and limitations

The previous three-run, VSync-on comparison reported 158.30 FPS for v0.15.0 and 144.88 FPS for CP25 (−8.48%). The five-run uncapped comparison did **not** reproduce that drop as a stable version-specific difference. The cause of the earlier result remains unknown.

There was a clear order effect in CP29: after the first round, the first measured build in each pair generally landed near 248 FPS while the second landed near 238 FPS. The paired difference therefore changed sign with the A/B order. The near-zero aggregate difference is not evidence that v0.16.0 is faster; order/environment effects reduce the strength of the conclusion. This test covers a static menu preview, not active gameplay or a moving camera route, and uses browser callback timing rather than GPU timestamps. It cannot rule out a gameplay-only performance regression.

The CP29 data remain an internal QA observation and were **not** added to public website benchmark data.

## Screenshot and raw evidence

All captures are actual screenshots of the running game, taken outside measured intervals:

- v0.15.0 [before](screenshots/cp29/v0.15.0-before.png) · [after](screenshots/cp29/v0.15.0-after.png)
- v0.16.0 [before](screenshots/cp29/v0.16.0-before.png) · [after](screenshots/cp29/v0.16.0-after.png)
- [Raw A/B JSON with all callback intervals and per-run summaries](evidence/cp29/ab-benchmark.json)
- [Tech Tree assertions](evidence/cp29/tech-tree-results.json)
- [Renderer context](evidence/cp29/tech-tree-renderer-context.json)

## Release assessment

**READY WITH WARNINGS.** The exact candidate passed CI #186, and the targeted Tech Tree route passed 49/49 on the requested hardware renderer. The CP29 A/B does not substantiate the earlier −8.48% as a reproducible candidate regression, but the order effect and lack of an active-gameplay/GPU-timestamp measurement leave performance sign-off qualified. This is a development candidate only: v0.16.0 has not been merged, tagged, published, or deployed to Pages. v0.15.0 remains the current public release. No CI, public release, tag, merge, or Pages deployment was created by CP29.
