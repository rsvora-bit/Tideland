# Tideland v0.18.0 — verified status (updated 16 Dec 2026)

## Latest continuation: CP05 material gallery + CP08 keyboard regression

- Current local worktree is clean at `8e08434b4e2a8470652647d403b1eb08934a2d8c` on `codex/cp05-integrated-prep`; canonical remote remains `05fbefd1115b816933597d297ed9da9c7ecc8421`. No push has occurred. CI #351 applies to the older remote SHA only.

- [x] CI #351 (`49629231627`) reached a terminal result on `05fbefd1115b816933597d297ed9da9c7ecc8421`: every applicable job succeeded; Legacy parity and Historical Archive Compatibility were skipped by routing, not passes.
- [x] Reproduced the Development Island material-gallery keyboard failure, found that global gameplay input called `preventDefault()` for Space while a button had focus, and corrected the input guard for buttons, links, role-buttons and editable content. F1/F3/F4/F10 remain globally available.
- [x] Material cache and gallery errors now identify the failing asset/URL rather than reporting an unhelpful generic error.
- [x] Focused unit suite: 3/3 passed. QA production build/typecheck passed. `node --check scripts/qa/rendering/development-island-qa.mjs` and `git diff --check` passed.
- [x] Headed Development Island `--scope=gallery` passed on Apple M5 / Chrome ANGLE Metal. The QA confirmed keyboard Space activation, all 61 candidate materials loaded and uploaded, all samples in camera view, estimated gallery memory below the 350 MiB bound, 199/199 candidate textures disposed after hide, reset/exit and byte-for-byte save/settings isolation, and no browser/page errors.
- [x] Full `npm test`: 776/776 across 89 files after the gallery/error-diagnostic changes. The first run exposed a KTX2 fallback-reason change; the fix now decorates only ordinary WebP load errors and preserves the exact KTX2 reason.
- [x] Development material asset verifier: 334 selected surface variants / 55 materials and 18 KTX2 variants passed.
- [x] Ordinary production build and QA-bridge exclusion smoke passed when run with the required local static preview server; Vite reports its existing large-chunk advisory.
- [ ] Manual Pointer Lock verification remains blocked by the known host `WrongDocumentError`; not counted as passed.
- Evidence is local/ignored at `outputs/day-sprint/2026-12-16/cp05-material-gallery-final/` (four screenshots, contact sheet, capture manifest and material performance JSON). The manifest confirms exact build SHA `69fb41b0dbeb50ae09264b2eabcb77b61b4444db`, Chrome 159 / ANGLE Metal on Apple M5, 1920×1080, DPR 1. No GPU performance samples were captured.
- Worktree was clean after exact-SHA QA, full tests and builds. The source/doc fix is committed locally as `69fb41b`; no push has occurred.
- One-time continuation scheduling did not persist: the app rendered a suggestion, but a fresh automation lookup still showed only an unrelated finished task. Do not report the new task as scheduled.
- Follow-up keyboard hardening: gameplay-key filtering now uses the nearest interactive ancestor, covering nested button labels/icons and editable descendants. Focused `src/input/Input.test.ts`: 3/3 pass; production build and `git diff --check` pass (code commit `8e08434`). No Blender or `gltfpack` executable is installed, so a valid offline foliage-impostor atlas pilot cannot be produced with the available tools; keep that CP03 item blocked rather than fabricate an atlas.
- Exact-SHA retest on `8e08434`: QA build manifest verified (789 files); headed Chrome / ANGLE Metal reported Apple M5; `--scope=gallery` passed all checks, including 61 uploaded materials, 199/199 candidate textures disposed, reset/exit and byte-identical save/settings, with no console/page errors. Pointer Lock acquisition/reacquisition was explicitly skipped due to host `WrongDocumentError`. Screenshot evidence: `test-results/development-island-gallery/`; manifest records exact SHA. A preliminary headless SwiftShader invocation closed before the gallery loaded and is not counted. Full unit suite after the follow-up: 779/779 tests across 90 files.

## Active task list

- [x] CP02: extend `world-performance-qa.mjs` for visible Chrome + ANGLE Metal, GPU-query sampling, RAF intervals, and strict exact-build checking.
- [x] CP02: four headed Apple M5/Metal runs on High, seed 731942, VSync off; 161 valid GPU samples, zero dropped/disjoint queries, zero browser errors.
- [x] CP02: record route-specific provisional draw-call, triangle, GPU-time and load-time budgets; clearly separate renderer object counts from byte estimates.
- [x] CP02: add a deduplicated decoded mip-chain estimate for textures referenced by visible scene materials; unsupported/unknown inputs return an incomplete estimate, not a fabricated byte total.
- [x] CP02: headed M5 QA reported 59 unique scene-material textures, 27,262,076 decoded bytes (26.0 MiB), zero unknowns and zero compressed payloads. This excludes render targets and driver allocations; 79 renderer texture objects remain a distinct count.
- [x] CP02: committed baseline/harness/estimate as `6c5944af5fdd464fa51d60c6839aac095c4ceb8a`; clean immutable QA bundle, manifest, and two headed Chrome/Apple M5 Metal captures verified the exact SHA. Spawn and center routes each had 40 valid GPU samples and zero dropped/disjoint queries.
- [x] CP06: optimize candidate foam texture sampling to skip map fetches where the shoreline foam band contributes zero; exact-SHA M5/Metal rendering QA passed on `d69cff159aaacec69034c53482bb1ab689dfef5f`.
- [ ] CP02: run the harness on a clean exact-SHA QA build under project Node 22 when that runtime is available.
- [x] CP03: finish saved matched vegetation A/B QA and verify image differences on Apple M5 / ANGLE Metal.
- [x] CP03: ensure captures contain the game canvas without UI overlay; preserve strict same-camera/settings assertions.
- [x] CP03: clean QA build and complete headed vegetation scope on local exact SHA `8c51f1fe1a96430d4ad9478b0114abe79e150f56`.
- [x] Record six pixel-difference results, save/settings isolation, reset/exit and browser error checks.
- [x] CP03: preserve the explicit no-shadow policy for generated tree crowns when graphics quality changes; add a regression test.
- [x] CP03: full unit suite 772/772 (88 files), TypeScript and QA build; targeted world-art suite 47/47.
- [x] Re-run M5 headed tree-culling QA on the clean exact-SHA build `78034c34ca9a36f4f288dffd3b8ae91d10f67703`; seed 731942, 1,500 trees, harvest/fall/save-reload and zero browser/WebGL errors.
- [x] CP03: standard production build and live production QA-bridge exclusion smoke passed.
- [x] CP03: add an exact browser-level preset regression assertion; headed M5 QA passed on exact `93092805bc2021bcdb22ec31121b6e29feb52c0a` with 30 generated canopy meshes checked under each of Low/Medium/High/Ultra (all shadow flags remain false).
- [x] CP08: Development Island material gallery keyboard Space activation passed in full headed M5/Metal vegetation QA on exact `29a97ded485c8d364461f403c6d322ce18ec913f`.
- [x] CP08: require the gallery toggle to be in the browser's Tab order; exact commit `1d4e893` passed headed M5/Metal vegetation QA (41 captures, six A/B pairs, save/settings isolation, reset/exit and zero browser errors).
- [x] Evaluate every required job in remote CI #351 for `05fbefd1115b816933597d297ed9da9c7ecc8421`; all applicable jobs passed, including Tech Tree, all six material shards and Material Shared. Legacy parity and Historical Archive Compatibility were skipped by routing.
- [ ] After final exact-SHA checks, review ancestry and fast-forward validated local work to the canonical branch if the remote HEAD is still unchanged.
- [ ] Obtain exact-SHA CI for `69fb41b` after safe integration; CI #351 did not test this commit.
- [ ] Continue remaining CP03/CP05/CP06/CP07/CP08 engineering gates; do not begin CP09.

## Current repository and CI

- Worktree: `/Users/romansvora/.codex/worktrees/v018/Tideland-cp05-integrated-prep`.
- Local branch: `codex/cp05-integrated-prep`; latest committed HEAD `06a4a32e74b498b4d6c0254ec846c3fe0be552df`; current working diff includes CP05/CP08 material gallery diagnostics and keyboard activation fix. CP02 baseline code commit `6c5944af5fdd464fa51d60c6839aac095c4ceb8a`, exact-M5 follow-up docs `ef4ed78e937b51d5bf189af62289b4f88c9d0a6e`; latest CP08 QA source ancestor `1d4e893118dab4c696873e305255f080b983a315`; latest CP03 shadow QA source `93092805bc2021bcdb22ec31121b6e29feb52c0a`; canopy fix `5f8330a`.
- Canonical remote `dev/v0.18.0-living-world`: last verified `05fbefd1115b816933597d297ed9da9c7ecc8421`.
- Local commits not pushed: previous CP03/CP08 engineering commits and CP02 `6c5944a`, exact-M5 docs `ef4ed78`, CP06 shader guard `d69cff1`; additional CP06/status documentation is pending. This branch is local-only, not the canonical remote branch; integrate via verified fast-forward only after CI #351 ends and required gates pass.
- CI #351, run `49629231627`, tested exact remote SHA `05fbefd`: [GitHub Actions](https://github.com/rsvora-bit/Tideland/actions/runs/49629231627). Terminal result: all applicable jobs succeeded; Legacy v0.16 parity and Historical Archive were skipped by routing and are not passes.

## CP02 M5 baseline (local, not integrated)

- Harness and four-run measurements are documented in `CP02-M5-PERFORMANCE-BASELINE.md`; evidence is in ignored `outputs/day-sprint/2026-12-15/cp02-m5-baseline-{r1,r2,r3,pair}/`.
- Same normal world seed `731942`, High, 1280×720/DPR1, VSync off, headed Chrome 159 on Apple M5 ANGLE Metal. GPU p50 median 8.56 ms, p95 median 10.01 ms; four runs/161 valid queries, zero drops/disjoint. Draw calls 484; visible triangles 2,318,110; menu readiness 3.61–4.13 s; prepared-world entry 196–247 ms.
- `world-performance-qa.mjs` syntax, diff whitespace and headed browser harness passed. Full unit suite passed 776/776 across 89 files; the new estimator unit suite passed 4/4 again. TypeScript, production build and ordinary production QA-bridge exclusion passed. Clean QA build and exact-SHA manifest passed for `6c5944af5fdd464fa51d60c6839aac095c4ceb8a`. Two exact-SHA captures: spawn GPU p50/p95 8.93/9.60 ms, 484 draw calls, 2,318,110 triangles, 4.63 s menu readiness; center GPU p50/p95 8.44/9.64 ms, 264 draw calls, 1,512,426 triangles, 3.40 s menu readiness. Both estimated 26.0 MiB for visible scene-material textures and had 40 valid GPU samples, no dropped/disjoint queries, and zero browser errors. Local Node is 24.18.0 rather than project Node 22. No performance comparison claim is made.
- Visible scene-material estimate was complete at 26.0 MiB; proposed fixture budget is 32 MiB. It excludes render targets, compositor allocations, driver padding and textures not attached to visible scene materials. Candidate-family estimates remain separate.
- Pointer Lock returned host `WrongDocumentError`; not a benchmark failure, and it remains a manual gate.

## Latest CP03 matched A/B QA

- QA commit/build: `8c51f1fe1a96430d4ad9478b0114abe79e150f56`; clean QA build completed with `VITE_TIDELAND_QA=1 npm run build`.
- Headed Chrome 159 on Apple M5, renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M5, Unspecified Version)`.
- Six matched pairs: `tree_small_02` and `shrub_01`, close/medium/distant, LOD0/1/2. Matched camera/FOV, canvas/DPR, High preset, clear weather and 10:00. Per-pair triangle-budget and LOD assertions passed.
- New canvas-pixel assertion uses channel delta >12 and requires at least 0.1% changed pixels. Measured ratios: shrub close 3.8846%, medium 0.9860%, distant 1.2630%; tree close 7.5256%, medium 3.4566%, distant 1.9428%. All six exceeded threshold.
- Full vegetation scope passed candidate/Original toggles, selected model/LOD/material checks, alpha mip coverage, byte-for-byte save/settings isolation, reset and safe exit. No unexpected browser console/page errors.
- Pointer Lock remains unverified in this host because browser automation previously returned `WrongDocumentError`; do not count it as passed.
- Evidence (local/ignored): `outputs/day-sprint/2026-12-15/cp03-ab-8c51f1f/`, including `vegetation-ab-pairs.json`, `capture-manifest.json`, PNG captures and `contact-sheet.png`. Build is exact local SHA above. Earlier gallery at `cp03-ab-28298b9` is historical, not the latest pixel-assertion run.

## CP03–CP08 status (verified, not overstated)

| Checkpoint | Implemented / validated | Integration and remaining gates |
| --- | --- | --- |
| CP03 Vegetation | Culling/LOD foundation is integrated; three-seed, harvesting/fall, AI LOS and save parity evidence exists. Optimized `tree_small_02` (299,997→83,831 tris) and `shrub_01` (156,012→79,998 tris) remain candidates. Latest six-pair M5 A/B browser QA passes with measurable image differences. `5f8330a` fixes the generated-crown shadow preset override; `9309280` adds strict QA coverage. Exact M5/Metal QA checks 30 generated canopy meshes per preset across Low/Medium/High/Ultra; all remain shadow-disabled, with harvest/fall/save-reload and zero errors. | Latest QA and shadow-fix commits remain local pending #351 and remote-head check. Roman visual approval and a practical distant-impostor pilot remain open. No unapproved production promotion. |
| CP04 Terrain | Reversible 64/128/256 m tiling and exact parity harness integrated; 12/12 route/config combinations and 36 valid GPU windows recorded on M5/Metal. | Tiled variant did not show a consistent win; original renderer stays default. |
| CP05 Materials/KTX2 | Shared material system and decoded mip-memory fix integrated; verifier covers 334 variants / 55 materials / 18 KTX2 maps. | More KTX2 requires a verified source/encoder chain; candidate visual review and selective expansion remain open. Do not invent provenance. |
| CP06 Living World | Candidate-only coastal foam adjustment plus guarded mask sampling passed exact-SHA rendering QA on d69cff1: 23 captures, all R1–R5 checks, save/settings isolation, reset/exit and zero browser errors. Six valid M5 GPU windows in the same fixed coast fixture. | Candidate median p50 +2.9% and p95 +4.4% versus Original in that narrow probe; no speedup claimed. Roman visual approval remains open; Original remains default. |
| CP07 World Diversity | Existing approved candidate inventory and isolated flora experiments available. | Reversible diversity work and owner review remain. No generation identity/layout changes. |
| CP08 Developer Tools | F1/F3/Shift+F3 and QA bridge separation exist; accessible gallery toggles were validated. | Manual user-operated Pointer Lock check remains open due host limitation; further gallery/tool polish remains. |

## Runtime and caution

- This Mac worktree reports Node `v24.18.0` and npm `12.0.1`; Node 22 was not found here. Existing local test/build validations passed under the available runtime, but this is a runtime difference.
- Full `npm test` after the canopy fix passed `772/772` across 88 files; `npx tsc --noEmit`, `VITE_TIDELAND_QA=1 npm run build`, and `tests/unit/world/world-art.test.ts` (47/47) passed. A fresh headed Apple M5/ANGLE Metal lifecycle QA then passed on exact clean build `78034c34ca9a36f4f288dffd3b8ae91d10f67703`: seed 731942, 1,500 deterministic trees, authored LOD and spatial culling, harvest/fall, save/reload identity/position/state parity, zero errors. A subsequent standard `npm run build` and live `scripts/check-no-qa-bridge.mjs` smoke passed (no production QA bridge or console/page errors). Evidence: `outputs/day-sprint/2026-12-15/cp03-shadow-78034c3/vegetation-qa.json`, plus `falling-tree.png` and `fractured-outcrop.png`.
- The updated shadow-policy assertion passed on a new clean headed M5/Metal build at exact `93092805bc2021bcdb22ec31121b6e29feb52c0a`: each preset reported 30 generated crown meshes and all 30 remained `castShadow:false`; tree LOD/culling, harvest/fall/save-reload and zero browser/WebGL errors also passed. Evidence: `outputs/day-sprint/2026-12-15/cp03-shadow-9309280/vegetation-qa.json` and captures.
- CP08 tab-order regression `1d4e893` passed a clean QA build and full headed `--scope=vegetation` QA on exact build `1d4e893118dab4c696873e305255f080b983a315`, Chrome 159 / Apple M5 ANGLE Metal. The test verifies the gallery control has `tabIndex >= 0`, focuses it, opens with Space, observes `aria-pressed=true`, and closes it. The complete run produced 41 captures and six A/B pairs; all prior model/LOD, measurable pixel differences, reset, save/settings isolation and zero page/console checks passed. Pointer Lock acquisition/reacquisition was skipped explicitly due host `WrongDocumentError`, not counted as passed. Evidence: ignored `test-results/development-island-vegetation/` (complete `capture-manifest.json`, `vegetation-ab-pairs.json`, screenshots and contact sheet).
- CI #351 is remote validation for `05fbefd`, not for local-only commits. Latest check: 19 jobs passed; Tech Tree and Material shards 4 and 5 are running; two historical compatibility jobs are skipped by routing. No new code has been pushed after that SHA.
- Do not alter main, tags, releases, save schema, generation identity, default candidate materials or publish v0.18.0.
