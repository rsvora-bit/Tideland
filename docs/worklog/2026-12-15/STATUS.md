# Tideland v0.18.0 afternoon status — 2026-12-15

## Current task list

- [x] CP03 telemetry fix integrated; CI #346 passed.
- [x] CP03 vegetation foundation and optimized tree/shrub candidates integrated through remote `2ab2b93`; three-seed QA and exact-build M5 A/B evidence exist. Owner visual approval and several engineering gates remain open.
- [x] CP04 tile experiment and route-parity QA integrated; repeated exact-build M5/Metal runs passed 12/12 routes/configurations. Follow-up lower-rate sampling produced 36/36 valid GPU windows across all variants/routes; tile candidates were slower on center/forest-edge and had no consistent coastal benefit. Original terrain remains default.
- [x] CP05 decoded mip-memory estimate fix integrated; CI #349 passed. Existing verifier covers 334 variants / 55 materials / 18 KTX2 maps. Additional KTX2 expansion remains blocked by missing verified source/encoder chain.
- [x] CP03 tree-culling/lifecycle QA passed for seeds `731942`, `314159`, and `42` on app build `858d8c6`: 1,500 trees, 64/128/256 m index coverage, authored LODs, felling through fall and compaction. Seed 42 used headed Apple M5 / ANGLE Metal; 731942 and 314159 used SwiftShader functional QA. A false early LOD read on seed 314159 was corrected in the QA harness with a bounded wait for the real state; the strict LOD1 assertion remains. Additional tree save/reload parity passed on exact QA build `28b2e09` / Apple M5 Metal, and new focused vegetation helper tests passed 6/6. Details and JSON evidence are linked in `CP03-TREE-CULLING-QA.md`.
- [x] CP03 targeted wildlife LOS QA passed on exact QA build `858d8c6` under both prior SwiftShader and headed Apple M5 / ANGLE Metal. A world tree blocked wolf pursuit/attack, clearing it restored pursuit, and there were no browser/WebGL console errors. Functional AI QA only, not performance evidence.
- [x] CP08 preview/gallery toggles now expose accessible pressed state; headed M5 Development Island gallery QA, focused tests and full unit suite passed locally.
- [x] CP03 matched vegetation A/B QA from `7928106` rerun on clean exact-SHA build `28298b9`: six pairs (tree_small_02 and shrub_01 at close/medium/distant LOD0–LOD2), 54 PNGs including 12 UI-hidden canvas-only captures, 1920×1080, Chrome 159 / Apple M5 ANGLE Metal, matched camera/FOV/High/clear/10:00; save/settings isolation and zero page/console errors passed. Pointer Lock remained host-skipped (`WrongDocumentError`), not a PASS. Local QA-tool commits `2979d31` and `28298b9` are not pushed while CI #351 runs.
- [ ] CP03 ordinary-world canopy-shadow pilot and distant impostor pilot. Targeted M5 wildlife LOS, tree save/reload parity and three-seed culling/harvest/fall checks now pass.
- [x] CP04 matched GPU timer evaluation completed on Apple M5/Metal. All paired windows valid; results do not justify enabling tiled rendering by default.
- [ ] CP05 material-family visual review and selective KTX2 expansion where provenance/tooling permit.
- [x] CP06 candidate-only coastal foam width/blend improvement passed exact QA build `28b2e09` with 23 headed M5/Metal rendering captures, matched coast/storm state and safe Original/reset restoration. Optional matched performance QA on `0839445` collected six valid M5 GPU windows: candidate median p50 +2.0% and p95 +8.7% in one static coast scene; RAF stayed refresh-capped and draw/triangle counts matched. No whole-game performance claim; production default unchanged; Roman visual review remains open.
- [ ] CP07 reversible diversity experiment without world-identity changes.
- [ ] CP08 ordinary Chrome Pointer Lock manual gate and remaining tool polish.
- [ ] Final validation / release-readiness review. CP09 remains excluded.

## Repository and validation state

- Canonical remote: `dev/v0.18.0-living-world` at `05fbefd1115b816933597d297ed9da9c7ecc8421`.
- Local worktree: `/Users/romansvora/.codex/worktrees/v018/Tideland-cp05-integrated-prep`, local branch `codex/cp05-integrated-prep`.
- Local checkout branch is `codex/cp05-integrated-prep`; local HEAD `28298b98753fcb77de1478e269d21c208828fabd` includes the validated unobstructed-capture QA change; canonical remote remains `05fbefd1115b816933597d297ed9da9c7ecc8421`. Only the two worklog files are currently modified beyond HEAD.
- CI #350 passed on previous base `2ab2b93`: [Actions run 49608770328](https://github.com/rsvora-bit/Tideland/actions/runs/49608770328). The new local series was pushed at exact SHA `05fbefd`; CI #351 / run `49629231627` is in progress on that SHA: [Actions run 49629231627](https://github.com/rsvora-bit/Tideland/actions/runs/49629231627). Quick CI, QA/production builds, website QA, production bridge, save, world, interface, geometry and collision passed; island, rendering, Tech Tree and material jobs are still running. Do not push another change until they complete and are evaluated.
- Current local validation: `npm test` 771/771 (88 files) on `2979d31`; clean QA build and full headed vegetation scope on exact `28298b9` passed; `node --check` and `git diff --check` passed; earlier production build and production QA-bridge exclusion passed (existing large-chunk advisory), material verifier passed (334 variants / 55 materials / 18 KTX2), current headed M5 CP06 rendering/performance QA passed. Release metadata and both npm audits previously passed; package manifests are unchanged.
- Runtime is Node 24.18.0 / npm 12.0.1 on Apple M5. This worktree has no detected Node 22 installation. No `toktx`, `basisu`, or `ktx` executable and no original Ground056/Foam source set were found; do not make provenance claims for synthetic KTX2 outputs.

## Checkpoint matrix

| Checkpoint | Implemented | Local validation | Remote integration / CI | Approval / remaining blocker |
| --- | --- | --- | --- | --- |
| CP03 | Spatial/frustum culling, per-instance LOD, selected reduced tree/shrub candidates, preview wind-depth assertion. | Three-seed QA, 41-capture earlier A/B, plus clean exact-SHA `28298b9` rerun: six matched pairs / 54 PNGs (12 UI-hidden canvas captures) for tree_small_02 and shrub_01 (close/medium/distant, LOD0–2). M5/Metal, matched camera/settings/weather, save/settings isolation, zero page/console errors. | Foundation CI #346 passed; follow-up A/B capture enhancement locally validated on exact `28298b9`; not pushed. CI #351 still tests remote `05fbefd`. | Roman visual approval, ordinary-world canopy-shadow pilot and distant impostor work. |
| CP04 | Reversible 64/128/256 terrain tiles and repeated measurement harness. | Exact M5/Metal parity QA 12/12; follow-up all 36 GPU windows valid. Candidate GPU p50/p95 higher on center/forest-edge; coastal results near Original; RAF mixed. | Base experiment integrated; CI #348 passed; measurement update pushed at `05fbefd`, CI #351 in progress. | Original remains default; no measured performance basis to switch. |
| CP05 | Decoded mip-memory estimator; shared material pipeline and current KTX2 registry. | Current 771/771 suite and material verifier passed. | Estimator integrated; CI #349 and #350 material jobs passed. | Visual family approval; further KTX2 requires verified originals and encoder. |
| CP06 | Existing R1–R5 controls plus candidate-only R5 coast foam width/blend tune. | Exact QA build `28b2e09`; headed M5/Metal Rendering QA passed 23 captures. Optional exact-build probe `0839445`: 6/6 valid GPU windows; narrow static-scene cost recorded, RAF refresh-capped. | pushed at `05fbefd`; exact-SHA CI #351 in progress. | Roman visual approval; limited probe is not a whole-game performance result. Original default unchanged. |
| CP07 | Existing approved candidate inventory and isolated flora pilots. | Provenance and candidate checks exist. | No new-generation change. | Keep identity deterministic; visual approval required. |
| CP08 | F1/F3/Shift+F3, QA bridge separation, accessible preview toggles. | Headed M5 gallery QA passed; current production QA-bridge exclusion passed; full Pointer Lock is host-skipped (`WrongDocumentError`). | accessibility follow-up pushed at `05fbefd`; exact-SHA CI #351 in progress. | Ordinary user-operated Pointer Lock and remaining gallery/tool review. |

## Evidence

- Fresh CP03 vegetation A/B gallery and contact sheet for exact clean build `05fbefd`: `outputs/day-sprint/2026-12-15/cp03-ab-05fbefd-clean/index.html`, `vegetation-ab-contact-sheet.png`, and complete `vegetation-ab-pairs.json` (local/ignored). 6 matched pairs, 42 screenshots.

- CP03 three-seed report: `docs/worklog/2026-12-15/CP03-THREE-SEED-QA.md`; captures in `outputs/day-sprint/2026-12-15/cp03-three-seed-metal/`.
- CP03 vegetation A/B gallery/contact sheet for exact clean build `2979d31`: `outputs/day-sprint/2026-12-15/cp03-ab-28298b9/index.html` and `vegetation-ab-contact-sheet.png`; manifest `vegetation-ab-pairs.json`; 54 local/ignored PNGs. Candidate visual review remains pending.
- CP04 repeated results: `docs/worklog/2026-12-15/CP04-REPEATED-TERRAIN-PERFORMANCE.md`; prior capture `outputs/day-sprint/2026-12-15/cp04-repeated-m5-a656b70/`, valid lower-rate M5 run `outputs/day-sprint/2026-12-15/cp04-repeated-m5-lower-rate-16/`.
- CP06 coastal foam A/B and optional performance probe: `docs/worklog/2026-12-15/CP06-COASTAL-FOAM-CANDIDATE.md`; evidence in `outputs/day-sprint/2026-12-15/cp06-foam-perf-m5-final/`.
- CP08 accessible toggles: `docs/worklog/2026-12-15/CP08-ACCESSIBLE-PREVIEW-TOGGLES.md`; screenshots and JSON manifest in ignored `test-results/development-island-gallery/`.
- CP08 manual Pointer Lock procedure: `docs/worklog/2026-12-15/CP08-POINTER-LOCK-MANUAL.md`.

## Next

1. Monitor CI #351 on exact SHA `05fbefd`; several required subsystem jobs remain active. Do not push while they run. After completion, evaluate all required outcomes and recheck remote HEAD before integrating local `2979d31` plus the worklog update.
2. Continue independent local CP03–CP08 engineering and QA while CI runs; push only after evaluating #351.
3. While that CI runs, continue independent remaining CP03–CP08 work; do not push another series before evaluating that run.
4. Keep visual approval and manual Pointer Lock gates open. No main/tag/release/save/default-material changes.
