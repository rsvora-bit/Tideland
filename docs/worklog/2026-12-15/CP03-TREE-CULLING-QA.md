# CP03 — Tree culling and lifecycle QA

- Exact QA build source SHA: `858d8c696f5f844e1e5e92978809973bc9bffe0a` (the subsequent `5019924` commit changed only worklog text).
- Command: `TIDELAND_QA_SCREENSHOTS=0 node scripts/qa-server.mjs --mode=vite --port=5173 --log=/tmp/tideland-cp03-tree-culling-preview.log -- node scripts/qa/rendering/tree-culling-qa.mjs`.
- Result: PASS, seed `731942`, revision 6, 1,500 deterministic trees, no browser/WebGL errors.
- Renderer: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver)`. Functional QA only; not Apple M5 GPU or performance evidence.
- 64/128/256 m spatial-index evaluations covered the complete tree set without duplicate candidates. At the runtime 128 m cell size, 397 cells index 1,500 trees; the final captured cull had 473 candidates, 303 visible trees and 0.30 ms reported cull CPU time.
- Authored per-instance tree LODs remained active. At the reported route, High displayed 320,324 visible triangles and Ultra 437,357. The test also validated model budgets and five climate-specific instanced rock variants.
- A harvested tree remained in its compact instance slot while falling, then was removed after settling. The final compacted instance count matched the visible count.
- Detailed local JSON: ignored `test-results/tree-culling/vegetation-qa.json`. No screenshot capture was requested for this run.
- No gameplay, world generation, saves, tree IDs or collision rules were changed by this QA.

## Multi-seed LOD synchronization follow-up

- Tested the unchanged QA application build `858d8c696f5f844e1e5e92978809973bc9bffe0a` with the harness at local HEAD `847db62bd1307f08eb29a1a7907277351800c9c6` (only the QA script was modified).
- Initial seed `314159` run failed at the strict assertion because the script sampled the target's LOD after a fixed 380 ms; the browser had not yet published a cull update for the teleported camera. The captured diagnostic showed seed `314159`, target `tree-0` at `(-431.04, 4.47, 349.76)`, camera at `(-331.04, 14.87, 349.76)`, High preset, FOV 90°, and the still-stale LOD0. The expected High LOD1 threshold is 60 m; the actual camera/tree distance is about 100.5 m. No engine defect was reproduced.
- Updated `scripts/qa/rendering/tree-culling-qa.mjs` to wait for the real `treeLodForTest(id) === 1` state (bounded at 15 s) before continuing the existing exact LOD1 assertion. On timeout it now emits the tree, camera, true 3D distance, preset and LOD distribution. No assertion was removed or widened.
- Seed `314159` then passed the full 1,500-tree coverage, authored LOD, culling, harvest/fall/compaction and zero-browser-error checks on SwiftShader.
- Seed `42` passed the same complete harness on headed Chrome with actual Apple M5 ANGLE Metal. It reported 1,500 indexed trees; 64/128/256 m indexes covered all trees; High rendered 627 instances / 336,366 triangles and Ultra 881 / 496,912 triangles at the captured route; the tree remained instanced while falling and compacted after settling; zero browser/WebGL errors.
- QA JSON evidence is under ignored `outputs/day-sprint/2026-12-15/cp03-tree-culling-regression/` (`seed-731942-prior-swiftshader.json`, `seed-314159-swiftshader.json`, `seed-42-apple-m5-metal.json`). The first two are functional software-renderer evidence only; only the seed 42 run is actual M5 GPU execution, not a representative performance benchmark.
- `node --check scripts/qa/rendering/tree-culling-qa.mjs` and `git diff --check` passed after the harness change. Full application regression suite was not rerun because application source did not change.
- Added `src/rendering/vegetationSpatial.test.ts` to cover authored tree LOD hysteresis boundaries, preset/FOV thresholds, deterministic negative-coordinate cell indexing, bounded cell queries, input rejection, fall direction, and rotated grass-cell overlap. Targeted result: 6/6 tests passed. This adds quick regression coverage without changing runtime behavior.
- Extended the tree-culling browser QA to save the isolated fresh QA world after harvesting, reload it through the normal Continue flow, and assert seed, world revision, exact tree ID/position, depleted-tree state, and normal (non-testing) mode. Headed Chrome 159 on Apple M5 / ANGLE Metal passed for seed `42` against exact build SHA `28b2e09fa77d875cbaa232d5a712e97456ce90ef`; zero page/console/WebGL errors. The isolated browser context performed this save; no existing player save was accessed. JSON is `outputs/day-sprint/2026-12-15/cp03-tree-culling-regression/seed-42-apple-m5-metal-save-reload.json`.

## Wildlife line-of-sight on Apple M5

- Extended `scripts/qa/gameplay/wildlife-los-qa.mjs` with an opt-in headed Chrome mode. In headed Metal mode it asserts the renderer identifies Metal before exercising the existing assertions; the default software QA mode remains available.
- Ran against the same app QA source build `858d8c696f5f844e1e5e92978809973bc9bffe0a` with Chrome 159 and `ANGLE (Apple, ANGLE Metal Renderer: Apple M5, Unspecified Version)`.
- Result: PASS. A real tree trunk blocked the wolf's sight ray; while occluded it did not enter attack state or damage the player; after the ray cleared, the wolf resumed pursuit. No browser application or WebGL console errors.
- Command: `CHROME_BIN='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' TIDELAND_QA_HEADED=1 TIDELAND_QA_ANGLE=metal TIDELAND_QA_SCREENSHOTS=0 node scripts/qa-server.mjs --mode=vite --port=5173 --log=/tmp/tideland-cp03-los-metal.log -- node scripts/qa/gameplay/wildlife-los-qa.mjs`.
- The run is functional AI/occlusion QA, not performance evidence. No save data, world identity, or collision rules were changed.
