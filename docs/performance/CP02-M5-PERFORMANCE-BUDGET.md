# CP02 — Apple M5 performance budget

## Scope

This is a provisional engineering budget for one reproducible reference scene: Apple M5 MacBook Air, headed Chrome/ANGLE Metal, seed `731942`, High preset, spawn view, 1280 × 720, DPR 1, VSync off. It is not a minimum hardware specification and does not generalize to other views, presets, computers or browsers.

The numeric limits and exact reference record are versioned in [`cp02-m5-high-spawn-v1.json`](cp02-m5-high-spawn-v1.json). The exact-build reference was `6c5944af5fdd464fa51d60c6839aac095c4ceb8a`; it reported GPU p50/p95 8.93/9.60 ms (40 valid samples), 484 draw calls, 2,318,110 triangles, 27,262,076 decoded bytes of complete scene-material texture estimates, 4.63 s menu readiness and 205 ms prepared-world entry. Three additional same-session runs reported GPU p50 8.50–9.22 ms and p95 9.79–10.17 ms; their summaries do not record an exact build SHA, so they inform margin only and are not treated as exact-build parity evidence.

## Gate values

- GPU p50 ≤ 11.5 ms; GPU p95 ≤ 12.5 ms, using supported timer queries with at least 30 samples and zero dropped/disjoint samples.
- Draw calls ≤ 550; triangles ≤ 2.6 million.
- Complete decoded scene-material texture estimate ≤ 32 MiB. This is an estimate, not physical VRAM, and excludes render targets and driver allocations.
- Menu ready ≤ 5.5 s; prepared-world entry ≤ 350 ms.
- RAF p95 and 1% low are reported for context and do not replace GPU timing or gate this budget.

The limits leave margin above the exact-build baseline and observed repeated-run range. Recalibrate only using repeated matched measurements and a recorded exact build. Unsupported GPU timing, incomplete texture estimates, wrong settings, or missing samples fail the gate instead of silently substituting RAF data.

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
