# Tideland v0.18.0 afternoon status — 2026-12-15

Continuation: CP04 exact-SHA headed QA on `a656b70` passed 12/12 variant-route combinations on Apple M5 / ANGLE Metal. Repeated RAF measurements were mixed and display-scheduling limited; most GPU windows were invalidated by dropped queries, and the valid candidate coast windows have no valid original baseline. Full results are in `CP04-REPEATED-TERRAIN-PERFORMANCE.md`; original terrain remains default. CI #350 (`2ab2b93`) remains in progress; no subsequent push yet.

Canonical branch: `dev/v0.18.0-living-world`
Latest verified remote SHA: `a61afb9d77ea222a9d31ebc65e3817c88b94edd4`
Local prep branch: `codex/cp05-integrated-prep`; candidate assets are at `ae8cf15`. Matched A/B QA passed on exact headed build `e53eb2e` using Apple M5 / ANGLE Metal; 41 captures and six pairs are saved locally. Local commits descend directly from remote `a61afb9`; none of this prep branch is pushed.
Remote CI #349 for `a61afb9` completed SUCCESS: Quick CI, production/QA builds, Development Island world, Material Shared and all six material shards passed; unrelated subsystem jobs were skipped by routing.

## Checklist

- [x] CP03 telemetry assertion correction remote-integrated; exact-SHA CI #346 passed.
- [x] CP04 reversible terrain evaluation and parity QA remote-integrated; local Apple M5 parity 12/12; exact CI #348 passed. Original terrain stays default.
- [x] CP05 decoded-memory estimator fix remote-integrated; exact CI #349 passed. Broader material-family expansion/approval remains open.
- [x] CP03 vegetation foundation remote-integrated; three-seed headed Apple M5 QA passed on 731942, 314159, 42 against source `a61afb9`.
- [x] CP03 reduced tree/shrub candidates restored; provenance verifiers passed, and the 41-capture headed Apple M5 exact-build A/B run passed at `e53eb2e`.
- [x] Fresh exact-build A/B captures for the recovered candidate outputs completed on `e53eb2e`; six pairs, close/medium/distant for each asset, exact camera/settings/weather/time and expected LOD/triangle budgets. Owner visual approval remains pending.
- [x] Matched close/medium/distant A/B assertions in `scripts/development-island-qa.mjs`: syntax and focused tests 16/16 pass; exact-build headed browser run passed with zero page/console errors. Real Pointer Lock remains blocked by host `WrongDocumentError` and is a separate manual gate.
- [x] CP03 canopy behavior probed on Apple M5; no isolated canopy-only cost or visual conclusion yet.
- [x] CP08 manual Pointer Lock procedure documented; real user-operated Chrome check remains unverified.
- [ ] CP03 AI LOS/save-reload parity, visual approval, safe canopy pilot and distant impostor pilot remain open.
- [ ] CP04 repeated captures are complete; conclusive matched GPU performance comparison remains open because the timer queue drops queries. Original renderer stays default.
- [ ] CP06 demonstrable water/weather implementation, CP07 diversity experiment, and remaining CP08 gallery/tool polish remain open; CP09 excluded.

## Verified checkpoint status

| Checkpoint | Implemented | Local validation | Remote integration / CI | Visual approval | Remaining blocker |
| --- | --- | --- | --- | --- | --- |
| CP03 | Spatial/frustum culling, per-instance LOD and two optimized candidate assets. | Three-seed QA plus 41-capture exact-build headed A/B QA passed; focused tests 16/16; current full suite 762/762, production build and QA-bridge exclusion passed. | Foundation CI #346 passed; local candidate commits remain unpushed pending scoped push. | Tree/shrub candidates pending Roman. | AI LOS/save parity; canopy-shadow and distant impostor engineering. |
| CP04 | Reversible 64/128/256 terrain-tile evaluation. | Apple M5 exact-SHA QA 12/12; 3×3 s RAF/GPU windows per route. RAF mixed; most GPU windows invalid due query drops. | Base experiment integrated; CI #348 passed. Measurement tooling is local pending current CI gate. | No promotion review. | Conclusive matched GPU performance comparison; no default change recommended. |
| CP05 | Decoded mip memory estimator; approved material/KTX2 system exists. | 18 focused / 762 total tests and builds passed on prior equivalent source. | Estimator integrated; CI #349 passed. | Material family review pending. | Selective KTX2 expansion, full fallback/lifecycle review, owner choices. |
| CP06 | Existing R1–R5 water/weather/render controls. | Prior M5 smoke passed; no new improvement verified in this sprint. | No new CP06 change. | New water/weather candidates need review. | Implement a specific measurable improvement. |
| CP07 | Existing world candidate inventory and isolated flora pilots. | Current inventory/provenance checks exist. | No new generation changes. | All new visual candidates await Roman. | Reversible biome/landmark/understory work without identity changes. |
| CP08 | F1/F3/Shift+F3 tools and QA bridge separation. | Prior UI smoke passed; Pointer Lock manual remains open. | Existing features integrated; candidate gallery correction not yet remote. | Gallery must show exact current outputs. | R-3 gallery UX, real-device Pointer Lock, Gemini audit. |

## Evidence

- CP03 three-seed QA: `docs/worklog/2026-12-15/CP03-THREE-SEED-QA.md`; raw evidence under `outputs/day-sprint/2026-12-15/cp03-three-seed-metal/`.
- CP03 optimized model validation: `docs/worklog/2026-12-15/CP03-OPTIMIZED-VEGETATION-CANDIDATES.md`.
- CP03 current matched visual candidate gallery: `outputs/day-sprint/2026-12-15/cp03-vegetation-exact-e53eb2e/index.html`; structured evidence `vegetation-ab-pairs.json`, contact sheet `vegetation-ab-contact-sheet.png`. Historical gallery remains explicitly invalid for the current candidate hashes.
- CP03 canopy shadow probe: `docs/worklog/2026-12-15/CP03-CANOPY-SHADOW-PROBE.md`; raw evidence in `/tmp/tideland-cp03-canopy-on-off/`.
- CP08 manual gate: `docs/worklog/2026-12-15/CP08-POINTER-LOCK-MANUAL.md`.
- CP04 route evidence: `/Users/romansvora/.codex/worktrees/v018/Tideland-cp04-prep/outputs/day-sprint/2026-12-15/terrain-clean-f014e69/`.

## Next actions

1. CI #349 run `49556960636` is confirmed SUCCESS.
2. Verify both optimized candidate bundles and capture exact-build A/B images.
3. Before pushing, confirm remote HEAD remains `a61afb9` and no required CI is active; only normal fast-forward is allowed.
4. Preserve candidates as experiments until Roman's visual approval. Do not start CP09 or publish a release.
