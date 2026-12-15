# Tideland v0.18.0 afternoon status — 2026-12-15

## Current task list

- [x] CP03 telemetry fix integrated; CI #346 passed.
- [x] CP03 vegetation foundation and optimized tree/shrub candidates integrated through remote `2ab2b93`; three-seed QA and exact-build M5 A/B evidence exist. Owner visual approval and several engineering gates remain open.
- [x] CP04 tile experiment and route-parity QA integrated; repeated exact-build M5/Metal runs passed 12/12 routes/configurations. Follow-up lower-rate sampling produced 36/36 valid GPU windows across all variants/routes; tile candidates were slower on center/forest-edge and had no consistent coastal benefit. Original terrain remains default.
- [x] CP05 decoded mip-memory estimate fix integrated; CI #349 passed. Existing verifier covers 334 variants / 55 materials / 18 KTX2 maps. Additional KTX2 expansion remains blocked by missing verified source/encoder chain.
- [x] CP03 tree-culling/lifecycle QA passed for seeds `731942`, `314159`, and `42` on app build `858d8c6`: 1,500 trees, 64/128/256 m index coverage, authored LODs, felling through fall and compaction. Seed 42 used headed Apple M5 / ANGLE Metal; 731942 and 314159 used SwiftShader functional QA. A false early LOD read on seed 314159 was corrected in the QA harness with a bounded wait for the real state; the strict LOD1 assertion remains. Additional tree save/reload parity passed on exact QA build `28b2e09` / Apple M5 Metal, and new focused vegetation helper tests passed 6/6. Details and JSON evidence are linked in `CP03-TREE-CULLING-QA.md`.
- [x] CP03 targeted wildlife LOS QA passed on exact QA build `858d8c6` under both prior SwiftShader and headed Apple M5 / ANGLE Metal. A world tree blocked wolf pursuit/attack, clearing it restored pursuit, and there were no browser/WebGL console errors. Functional AI QA only, not performance evidence.
- [x] CP08 preview/gallery toggles now expose accessible pressed state; headed M5 Development Island gallery QA, focused tests and full unit suite passed locally.
- [ ] CP03 ordinary-world canopy-shadow pilot and distant impostor pilot. Targeted M5 wildlife LOS, tree save/reload parity and three-seed culling/harvest/fall checks now pass.
- [x] CP04 matched GPU timer evaluation completed on Apple M5/Metal. All paired windows valid; results do not justify enabling tiled rendering by default.
- [ ] CP05 material-family visual review and selective KTX2 expansion where provenance/tooling permit.
- [x] CP06 candidate-only coastal foam width/blend improvement passed exact QA build `28b2e09` with 23 headed M5/Metal rendering captures, matched coast/storm state and safe Original/reset restoration. Optional matched performance QA on `0839445` collected six valid M5 GPU windows: candidate median p50 +2.0% and p95 +8.7% in one static coast scene; RAF stayed refresh-capped and draw/triangle counts matched. No whole-game performance claim; production default unchanged; Roman visual review remains open.
- [ ] CP07 reversible diversity experiment without world-identity changes.
- [ ] CP08 ordinary Chrome Pointer Lock manual gate and remaining tool polish.
- [ ] Final validation / release-readiness review. CP09 remains excluded.

## Repository and validation state

- Canonical remote: `dev/v0.18.0-living-world` at `2ab2b93ba4f1154ad3f67419f966c9e977dbf437`.
- Local worktree: `/Users/romansvora/.codex/worktrees/v018/Tideland-cp05-integrated-prep`, local branch `codex/cp05-integrated-prep`.
- Local HEAD is `e5df20eeecf388edaca24ac936b359b008a178ce` on `codex/cp05-integrated-prep`; tree save/reload QA is committed in `5646720`, CP04 measurement work in `fd3f739`/`7d2caeb`/`40b9ec4`/`3e81273`, and CP06 optional foam GPU probe in `2f44702`/`b6c2dc9`/`0839445`/`e5df20e`. Full suite at current code state: 771/771 across 88 files. Local commits after remote `2ab2b93` are ready for a scoped fast-forward push after the final remote-head check.
- CI #350 tested exact remote SHA `2ab2b93ba4f1154ad3f67419f966c9e977dbf437` and completed **SUCCESS**: [Actions run 49608770328](https://github.com/rsvora-bit/Tideland/actions/runs/49608770328). All mandatory jobs passed; unrelated routed jobs were skipped. New local commits still need their own exact-SHA CI.
- Current local validation: `npm test` 771/771 (88 files), production build and QA build passed (existing large-chunk advisory), production QA-bridge exclusion passed, material verifier passed (334 variants / 55 materials / 18 KTX2), current headed M5 CP06 rendering/performance QA passed. Release metadata and both npm audits previously passed; package manifests are unchanged.
- Runtime is Node 24.18.0 / npm 12.0.1 on Apple M5. This worktree has no detected Node 22 installation. No `toktx`, `basisu`, or `ktx` executable and no original Ground056/Foam source set were found; do not make provenance claims for synthetic KTX2 outputs.

## Checkpoint matrix

| Checkpoint | Implemented | Local validation | Remote integration / CI | Approval / remaining blocker |
| --- | --- | --- | --- | --- |
| CP03 | Spatial/frustum culling, per-instance LOD, selected reduced tree/shrub candidates, preview wind-depth assertion. | Three-seed QA and 41-capture exact-build A/B passed; local wind-depth, tree-culling/lifecycle, harvested-tree save/reload and targeted tree-occlusion wildlife LOS QA passed. | Foundation CI #346 passed; base at `2ab2b93` passed CI #350; latest local follow-up is ready for push/new CI. | Roman visual approval, ordinary-world canopy-shadow pilot and distant impostor work. |
| CP04 | Reversible 64/128/256 terrain tiles and repeated measurement harness. | Exact M5/Metal parity QA 12/12; follow-up all 36 GPU windows valid. Candidate GPU p50/p95 higher on center/forest-edge; coastal results near Original; RAF mixed. | Base experiment integrated; CI #348 passed; local measurement update awaits next exact-SHA CI. | Original remains default; no measured performance basis to switch. |
| CP05 | Decoded mip-memory estimator; shared material pipeline and current KTX2 registry. | Current 771/771 suite and material verifier passed. | Estimator integrated; CI #349 and #350 material jobs passed. | Visual family approval; further KTX2 requires verified originals and encoder. |
| CP06 | Existing R1–R5 controls plus candidate-only R5 coast foam width/blend tune. | Exact QA build `28b2e09`; headed M5/Metal Rendering QA passed 23 captures. Optional exact-build probe `0839445`: 6/6 valid GPU windows; narrow static-scene cost recorded, RAF refresh-capped. | Local commits only; next exact-SHA CI pending push. | Roman visual approval; limited probe is not a whole-game performance result. Original default unchanged. |
| CP07 | Existing approved candidate inventory and isolated flora pilots. | Provenance and candidate checks exist. | No new-generation change. | Keep identity deterministic; visual approval required. |
| CP08 | F1/F3/Shift+F3, QA bridge separation, accessible preview toggles. | Headed M5 gallery QA passed; current production QA-bridge exclusion passed; full Pointer Lock is host-skipped (`WrongDocumentError`). | Accessibility follow-up local; CI #350 passed on base, next exact-SHA CI pending push. | Ordinary user-operated Pointer Lock and remaining gallery/tool review. |

## Evidence

- CP03 three-seed report: `docs/worklog/2026-12-15/CP03-THREE-SEED-QA.md`; captures in `outputs/day-sprint/2026-12-15/cp03-three-seed-metal/`.
- CP03 model A/B gallery: `outputs/day-sprint/2026-12-15/cp03-vegetation-exact-e53eb2e/index.html` (local/ignored; candidate review pending).
- CP04 repeated results: `docs/worklog/2026-12-15/CP04-REPEATED-TERRAIN-PERFORMANCE.md`; prior capture `outputs/day-sprint/2026-12-15/cp04-repeated-m5-a656b70/`, valid lower-rate M5 run `outputs/day-sprint/2026-12-15/cp04-repeated-m5-lower-rate-16/`.
- CP06 coastal foam A/B and optional performance probe: `docs/worklog/2026-12-15/CP06-COASTAL-FOAM-CANDIDATE.md`; evidence in `outputs/day-sprint/2026-12-15/cp06-foam-perf-m5-final/`.
- CP08 accessible toggles: `docs/worklog/2026-12-15/CP08-ACCESSIBLE-PREVIEW-TOGGLES.md`; screenshots and JSON manifest in ignored `test-results/development-island-gallery/`.
- CP08 manual Pointer Lock procedure: `docs/worklog/2026-12-15/CP08-POINTER-LOCK-MANUAL.md`.

## Next

1. Recheck remote canonical HEAD and confirm local commits are a fast-forward from the successful CI #350 base.
2. Push the validated local CP03/CP04/CP06/CP08 series to the canonical branch and verify its exact-SHA CI.
3. While that CI runs, continue independent remaining CP03–CP08 work; do not push another series before evaluating that run.
4. Keep visual approval and manual Pointer Lock gates open. No main/tag/release/save/default-material changes.
