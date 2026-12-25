# CP02 — Apple M5 performance budget

## Scope

This is a provisional engineering budget for one reproducible reference scene: Apple M5 MacBook Air, headed Chrome/ANGLE Metal, seed `731942`, High preset, spawn view, 1280 × 720, DPR 1, VSync off. It is not a minimum hardware specification and does not generalize to other views, presets, computers or browsers.

The numeric limits and exact reference record are versioned in [`cp02-m5-high-spawn-v1.json`](cp02-m5-high-spawn-v1.json). The exact-build reference was `6c5944af5fdd464fa51d60c6839aac095c4ceb8a`; it reported GPU p50/p95 8.93/9.60 ms (40 valid samples), 484 draw calls, 2,318,110 triangles, 27,262,076 decoded bytes of complete scene-material texture estimates, 4.63 s menu readiness and 205 ms prepared-world entry. Three additional same-session runs reported GPU p50 8.50–9.22 ms and p95 9.79–10.17 ms; their summaries do not record an exact build SHA, so they inform margin only and are not treated as exact-build parity evidence.

## Gate values

- GPU p50 ≤ 11.5 ms; GPU p95 ≤ 14.5 ms (preliminary, see below; reference 12.5 ms), using supported timer queries with at least 30 samples and zero dropped/disjoint samples.
- Draw calls ≤ 550; triangles ≤ 2.6 million.
- Complete decoded scene-material texture estimate ≤ 32 MiB. This is an estimate, not physical VRAM, and excludes render targets and driver allocations.
- Menu ready ≤ 5.5 s; prepared-world entry ≤ 350 ms.
- RAF p95 and 1% low are reported for context and do not replace GPU timing or gate this budget.

The limits leave margin above the exact-build baseline and observed repeated-run range. Recalibrate only using repeated matched measurements and a recorded exact build. Unsupported GPU timing, incomplete texture estimates, wrong settings, or missing samples fail the gate instead of silently substituting RAF data.

## GPU p95 change, 2026-12-22

Roman approved **14.5 ms as a preliminary GPU p95 limit for High on Apple M5**. The original **12.5 ms stays in the report as a reference**: `informational.reference` in the checker and `gpuP95Reference` in the startup benchmark summary show whether a run is within it. It does not decide the result. GPU p50 and all other limits are unchanged, and so are the limits of the other profiles. **Final performance approval follows the Windows RTX 5060 QA.**

Measured on commit `6583868383171b6968f59091dbe76d7b4a295953`, 720 frames, 44 valid GPU samples per run, mains power, load average 4.0–4.6 (not an idle machine):

| Run | GPU p50 | GPU p95 | Within the 12.5 ms reference | Menu | World entry | Checks |
| --- | --- | --- | --- | --- | --- | --- |
| cold 1 | 11.03 ms | 12.33 ms | yes | 4,760 ms | 34 ms | 17/17 |
| cold 2 | 10.84 ms | 12.78 ms | no | 4,876 ms | 19 ms | 17/17 |
| warm 1 | 10.61 ms | 12.23 ms | yes | 5,108 ms | 21 ms | 17/17 |
| warm 2 | 11.17 ms | 12.75 ms | no | 5,164 ms | 23 ms | 17/17 |
| warm 3 | 11.18 ms | 12.73 ms | no | 5,209 ms | 22 ms | 17/17 |

Every run: 456 draw calls, 2,141,949 triangles, 17,257,584 bytes of scene textures (estimate).

Why the limit changed:

- 12.5 ms was set on 2026-12-15 above a p95 of 9.60 ms on `6c5944a`. The v0.19 island draws much more: location models, landforms, denser vegetation, weather and new materials.
- Three of these five runs are over 12.5 ms. An earlier series the same evening, after the test suites, gave 13.09, 14.40 and 14.42 ms on `b404e7d7` (same game code apart from the budget checker). The old limit therefore fails depending on heat and load.
- 14.5 ms covers all of those runs and stays below the 16.67 ms of a 60 Hz frame. The margin over the highest one is only 0.08 ms.
- In that earlier series one warm run also missed GPU p50 (12.06 ms) and menu time (5,587 ms). Those limits were not changed and can still fail on a warm machine.

## Running the checker

After running the existing `scripts/qa/rendering/world-performance-qa.mjs` and preserving its JSON output:

```sh
npm run check:performance-budget -- path/to/world-performance-qa.json
```

The checker selects `observation`, `current`, `baseline`, or the report root, then emits each gate and informational RAF values. `tests/unit/rendering/performance-budget.test.ts` covers passing data, unsupported timer queries, incomplete/over-budget texture estimates and mismatched settings.

## Validation on 2026-12-16

- Exact recorded M5 input: `outputs/day-sprint/2026-12-15/cp02-m5-exact-6c5944a/baseline.json` — PASS, 17/17 checks, including resolution, DPR and Chrome identity.
- Targeted unit suite: 5/5.
- Complete unit suite after integrating the gate: 790/790 across 92 files.
- `npm run check:performance-budget -- <exact baseline JSON>`: PASS, 17/17 checks on the actual M5 capture; the gate verified renderer, seed, view, High/VSync-off settings, 1280×720/DPR 1, Chrome UA, valid GPU timer window, scene counters, complete texture estimate and readiness times.
- `npm run build`: PASS (existing Vite large-chunk advisory).
- Environment for local implementation validation: Node 24.18.0 / npm 12.0.1. This is not a Node 22 validation.
