# Checkpoint 24 — Tideland Benchmark System 1.0

Status: implementation complete; final validation and CI are pending.

## Implementation

- Extended the existing F3 diagnostics with current and rolling-average FPS, average frame interval, 1% low, p95 frame interval, draw calls, triangles, canvas resolution, pixel ratio, graphics quality/render scale and VSync state. The HUD labels the source as animation-frame timing and explicitly says this is not GPU time.
- Added the main-menu Cinematic Benchmark using the isolated fixed-seed menu preview (seed `731942`). Five deterministic camera routes cover Coastal Morning, Forest Exploration, Settlement Sunset, Night Survival and Storm & Weather. Each production scene has a 2-second warm-up and 5-second measurement interval.
- Runs are disabled when a player save is active or the preview seed differs. Benchmark scenes temporarily change preview time/weather and camera, then restore their previous values. The code does not write saves/settings. Escape, cancel, tab hiding, focus loss, resize and WebGL context interruption invalidate the run.
- Added aggregate and per-scene average/minimum/maximum FPS, 1% lows, p95 frame interval, draw calls, triangles and a frame-interval graph. The result screen reports protocol/version, game version/commit, resolution, settings, VSync/scheduler caveat and local renderer identifier. It states the calculation definitions.
- Added a bounded 20-record local history, protocol/configuration-compatible comparison, validated JSON import (2 MB/100-record limits) and export. Results remain local; no hardware data is uploaded or placed in the website snapshot.
- Added `test:benchmark` and local-dev-only QA controls. These controls are absent in production builds. Website benchmark data declares protocol v1 and remains `NO RESULTS` until representative data exists.

## Focused validation

- `npx vitest run tests/benchmark.test.ts`: **4/4 passed**.
- `npm run build`: **passed** with the existing Vite chunk-size advisory (main JavaScript bundle is about 3.58 MB before gzip / 1.23 MB gzip).
- `npm run test:benchmark` with installed Playwright Chromium and SwiftShader: **passed**. Verified main-menu start, invalid cancellation, save/settings isolation, five fixed scenes, metrics, local history isolation, JSON export/import and no unexpected browser console/page errors.
- The first attempts that forced the system Google Chrome headless process stalled in its WebGL GPU service; the QA script now uses the installed Playwright Chromium. The successful run used software rendering for functional QA only. It is not a hardware performance result.
- A real benchmark on the MacBook display/GPU was not performed. No representative hardware results exist; the website correctly remains empty.
- Actual benchmark progress screenshot: [`docs/screenshots/cp24/benchmark-progress.png`](screenshots/cp24/benchmark-progress.png), 1280×800, Playwright Chromium, fixed preview seed 731942, Coastal Morning warm-up. It shows the in-game benchmark UI, not a performance result.

## Manual usage

Open the main menu with no active saved world, choose **Cinematic Benchmark**, and let all five scenes finish (about 35 seconds of configured warm-up/measurement, plus loading). Cancel/Escape is safe and marks the result invalid. Valid results offer JSON export/import and remain in this browser profile's local storage. Do not compare results unless protocol, scenes, dimensions, pixel ratio, settings and renderer match. For trustworthy hardware measurements, close background work and keep display/browser conditions stable; VSync and browser scheduling can cap reported FPS.

## Changed files

`README.md`, `scripts/tech-tree-qa.mjs`, `src/app/GameApp.ts`, `src/core/types.ts`, `src/ui/UI.ts`, `src/ui/style.css`, `src/benchmark/`, `src/vite-env.d.ts`, `tests/benchmark.test.ts`, `scripts/benchmark-qa.mjs`, `package.json`, `vite.config.ts`, `website/data/benchmarks.json`, `website/data/development.json`, `website/data/roadmap.json`, `website/assets/screenshots/site/` (fresh desktop/mobile capture and provenance), `docs/ROADMAP-WEB.md`, `docs/OVERNIGHT-PROGRESS.md`, `docs/screenshots/cp24/benchmark-progress.png`.

## Remaining

Full suite, dependency audits, release metadata validation, Tech Tree and Interface regressions, website QA, final save/tag integrity checks, CP24 commit and final CI are tracked in `docs/OVERNIGHT-PROGRESS.md` and the final `docs/OVERNIGHT-REPORT.md`.
