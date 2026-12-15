# CP02 — Apple M5 performance baseline

## Scope and method

Four exploratory headed Chrome runs used the local QA-enabled production bundle built from source HEAD `19e25cbd6b56d1944bac81908d9cf1f8336be834`. The stamp was `-dirty` because the measurement harness itself was being edited. These exploratory values are retained as history but superseded by exact-SHA captures below.

- Device: Apple M5 MacBook Air; renderer confirmed as `ANGLE (Apple, ANGLE Metal Renderer: Apple M5, Unspecified Version)`.
- Browser: Chrome 159, visible/headed, ANGLE Metal, DPR 1.
- World: seed `731942`, normal generated world, same spawn camera and High preset, 1280×720 canvas, render scale 1, VSync disabled.
- Each run warmed up for 3 seconds, then sampled 640 animation frames. GPU timer sampling interval was 16 frames.
- Four runs produced 161 valid GPU timer samples in total, with zero dropped or disjoint queries and no browser errors.
- Output evidence: `outputs/day-sprint/2026-12-15/cp02-m5-baseline-r1/`, `-r2/`, `-r3/`, and `-pair/` (ignored local outputs). Run 1 includes a screenshot; all JSON files retain full scene and timing data.

The final estimator capture on the same fixture used a fresh QA build with the estimator enabled (`19e25cbd6b56d1944bac81908d9cf1f8336be834-dirty`). It added 40 valid GPU query samples (no drops/disjoint, no browser errors) and reported **59 unique visible scene-material textures / 27,262,076 estimated decoded bytes (26.0 MiB), with zero unknown sizes and no compressed payloads**. Evidence: `outputs/day-sprint/2026-12-15/cp02-m5-with-estimate-final/baseline.json`. An earlier preliminary estimator capture remains in `cp02-m5-with-estimate/` but is superseded by the final validation capture.

## Exact-SHA validation

After committing the harness and estimator as `6c5944af5fdd464fa51d60c6839aac095c4ceb8a`, a clean QA build was stamped and SHA-256 manifested for that exact commit. Two visible Chrome / Apple M5 ANGLE Metal captures ran against the immutable local bundle with seed 731942, High preset, VSync off, DPR 1 and 640 sampled frames. Both satisfied the strict embedded-commit assertion, produced at least 40 valid GPU samples with zero dropped/disjoint queries, and had zero browser errors.

| Route | GPU p50 / p95 | RAF mean / p95 / 1% low | Draw calls | Visible triangles | Scene texture estimate | Menu ready / enter prepared world |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Spawn | 8.93 / 9.60 ms | 4.71 / 8.90 ms / 102 fps-equivalent interval | 484 | 2,318,110 | 26.0 MiB | 4.63 s / 205 ms |
| Center `(0,0)` | 8.44 / 9.64 ms | 3.96 / 7.60 ms / 115 fps-equivalent interval | 264 | 1,512,426 | 26.0 MiB | 3.40 s / 192 ms |

The RAF 1% low is a reciprocal of the slowest 1% of **animation-frame intervals**, not presented FPS. Evidence: `outputs/day-sprint/2026-12-15/cp02-m5-exact-6c5944a/baseline.json` and `outputs/day-sprint/2026-12-15/cp02-m5-exact-6c5944a-center/baseline.json`. The first run logged the known host Pointer Lock `WrongDocumentError` warning, but the harness had no page/console errors and did not exercise Pointer Lock; it remains a separate manual gate. Initial shader precompile exceeded its 2 s advisory threshold and completed via incremental warm-up; this is reported, not hidden.

These two routes support the provisional route-specific budgets below, but do not establish a cross-version performance improvement. The baseline uses the current candidate only; matched old/new version comparisons remain outstanding.

## Observed results

| Metric | Four-run range | Median |
| --- | ---: | ---: |
| GPU timer p50 | 8.50–9.22 ms | 8.56 ms |
| GPU timer p95 | 9.79–10.17 ms | 10.01 ms |
| RAF mean interval | 4.71–4.73 ms | 4.71 ms |
| RAF p95 interval | 8.8–9.0 ms | 8.85 ms |
| Draw calls | 484 | 484 |
| Visible triangles | 2,318,110 | 2,318,110 |
| World ready (menu) | 3.61–4.13 s | 3.89 s |
| Enter prepared island | 196–247 ms | 205 ms |

One QA snapshot reported 502 geometries, 79 renderer texture objects and 141 programs. These are renderer object counts, **not** GPU/VRAM byte measurements. The QA bridge now separately estimates unique textures attached to visible scene materials, including their decoded mip chain; the measured fixture estimate was complete. This estimate excludes render targets, compositor allocations, driver padding and any texture not attached to a visible scene material. The material-preview cache continues to expose per-candidate estimates.

RAF was deliberately uncapped and is reported only as browser animation-frame scheduling. Its calculated rate is not presented FPS and is not used as a performance claim. There is no before/after candidate comparison in this baseline.

## Provisional route-specific budgets

These are engineering regression limits for the exact High/1280×720/seed-731942 spawn fixture above, not universal targets for every biome, camera, or graphics preset:

- GPU timer: p50 ≤ 11 ms and p95 ≤ 12.5 ms; require at least 30 valid samples and zero dropped/disjoint queries. The p95 ceiling retains headroom below a 16.67 ms 60 Hz frame interval.
- Draw calls ≤ 535 and visible triangles ≤ 2.55 million.
- Visible scene-material texture estimate ≤ 32 MiB for this fixture; this is a decoded allocation estimate, not total GPU memory. Preserve `complete=true`; if unknown textures appear, treat the estimate as unavailable and investigate.
- Full initial world readiness ≤ 5.0 s; entry into the already prepared world ≤ 300 ms.
- Report renderer object counts separately. Retain and review the existing per-material decoded-mip estimate for every added candidate family.

Revisit these limits only with repeated, matched runs on a clean exact-SHA QA build and at least one additional representative camera route. Do not compare this result directly with Windows hardware or call the uncapped RAF rate a game FPS improvement.

## Limitations

- The QA runner host rejected Pointer Lock with `WrongDocumentError`; that warning did not affect the measurement path and remains a separate manual browser gate.
- Local environment has Node `v24.18.0` / npm `12.0.1`. Node 22 was not present. An isolated attempt to install `node@22` used a temporary npm cache; npm blocked the package install scripts, so no Node 22 binary was installed and project files were not changed by that attempt.
- CI #351 is still running against the remote SHA `05fbefd1115b816933597d297ed9da9c7ecc8421`; these local harness edits and measurements are not covered by that run.
