# Tideland — Web development roadmap

## Current direction approved 2026-12-20

**Update 2026-12-24:** Roman asked for one larger v0.20, *World & Survival Overhaul*, which joins the plans for v0.20 to v0.23 below in seven stages. See the [plan and backlog](V0.20.0-WORLD-SURVIVAL-OVERHAUL-PLAN.md). v0.19.0 was tagged on 2026-12-25; the work is on `dev/v0.20.0-world-survival-overhaul`. Co-op stays later.

Finish and validate v0.19 before release. Roman approved the following planning direction: v0.20 Building 2.0, v0.21 Survival and Economy, v0.22 Living Island systems, v0.23 original Visual Overhaul, and v0.24 Co-op Alpha. Exact scope remains subject to review and owner approval. Stable mechanics and data contracts precede the large visual refresh. See [the shared handover](CHAT-HANDOVER.md) for current status and [the research](https://docs.google.com/document/d/1KJ3XSW-TwsHTaLBNBgyanvFaXLi-eIVYCK83asx1bMo/edit) for proposals. Historical milestone descriptions below remain as context.

Decision (2026-12-04): continue the existing browser game on TypeScript, Three.js, Rapier and Vite. No engine migration. Preserve the playable v0.14.1 release, original visual identity and historical world/save compatibility.

Release review (2026-12-13): v0.17.0 World Overhaul integration source `8900989b5f3bbe4caf0cbe7858388b9996c3d0b7` passed all 15 CI jobs including 16 historical worlds and two copied baseline saves. Versioned candidate `adc2b6e00da14a369c601efbebf98733554041ac` underwent a follow-up Gemini audit and Windows RTX 5060 review (both READY WITH WARNINGS). Release cleanup addresses their workflow and website findings; original normal-world defaults remain active. See [PR #24](https://github.com/rsvora-bit/Tideland/pull/24) for final status and [release notes](releases/v0.17.0.md). Historical checkpoint reports below are not live status.

## v0.15.0 — Foundation Overhaul
- [x] Establish a dedicated development branch from main.
- [x] Inspect GameApp, GameSimulation, save storage, core state, terrain and CI.
- [x] Protect normal saves from the unload bypass during Testing Mode and world loading.
- [x] Add browser regression coverage using an existing normal save slot.
- [x] Integrate the complete unreleased v0.14.2 branch (109 commits) with a history-preserving merge into the development branch, PR #19; verify both unload fix and browser QA survived.
- [x] Defer save-slot replacement until successful world creation; preserve old data on validation/storage failure; block save writes and slot management during world loading.
- [x] Add atomic replacement unit coverage and safe-overwrite browser scenarios (browser execution pending).
- [x] Enable CI on `dev/**` pushes without enabling Pages deployment; run syntax check, unit suite and build.
- [x] Audit branch history; no branches deleted. See BRANCH-AUDIT.md.
- [x] Verify npm ci, QA script syntax, npm test (594/594, 58 files) and npm run build on integrated commit 7f48484c764dc668280e6436af0828cab921bf91 (GitHub Actions run 47414545024, success).
- [x] Execute integrated browser QA and record results: CI #165 on lighting and #168 on Foundation both passed World QA and Save QA at 7d860cba91fc46dd84854e367c8463cd1a1cf0c9.
- [ ] Audit failed world transitions, resource disposal and simulation/render boundaries.
- [x] Extract frame scheduling into FrameLoop, with four regression tests for mode switches, stale callbacks and shutdown (CI 47420304475: 598/598 tests and production build passed).
- [x] Wire Linux Chromium/SwiftShader save lifecycle browser QA into development CI; full run pending.
- [x] Start README Renaissance landing page and document UI/art direction in DESIGN-RENAISSANCE.md.
- [x] Apply first responsive loading-screen typography/progress improvements, retaining real pipeline and save format (visual QA pending).
- [ ] Continue narrowly scoped GameApp extraction after validation.
- [x] Checkpoint 04: restructure live-world main menu and direct save management; responsive card grid and small-window layout.
- [x] Extract localized loading presentation into its own module; align phases with actual initialization stages and add four regression tests.
- [x] Configure real loading/menu/save/gameplay captures and CI artifact upload; latest browser QA and screenshot review pending.
- [x] Checkpoint 04 CI: 602/602 tests across 60 files and production build passed (run 47421535724); browser execution still in progress at checkpoint 05 start.
- [x] Checkpoint 05: implement HUD/inventory/crafting visual changes, equipment durability display and independent hotbar readout with three unit regressions.
- [x] Extend browser QA with real inventory screenshot and slot-count assertions; runtime verification pending.
- [x] Audit current procedural PBR material families; see PBR-MATERIAL-AUDIT.md. No texture replacement yet.
- [x] Integrate checkpoint 05 HUD: PR #20 merged after complete browser validation, preserving original commits.
- [x] Checkpoint 06: review five actual checkpoint 04 screenshots; compact short-height menu and retain storm HUD assertion with longer software-renderer timeout. Run 47421535724 failed at wetness timeout after earlier menu/save/LOD assertions passed.
- [x] Implement first revision 6 periodic rock/soil material pilot and five unit regressions on dev/renaissance-pbr; CI and matched visual/performance review pending.
- [x] Checkpoint 07: review checkpoint 05 screenshots and browser failure; capture isolated gameplay/inventory before hazard tests and add wetness diagnostics.
- [x] Bind shared mineral normal map, implement coastal light profile, light-space shadow snapping and refined grading; add four regression cases. Correct two checkpoint 06 failed assertions with explicit quantization bound and shader key update.
- [x] Checkpoint 07 unit suite and build passed: 614/614 tests in 63 files (run 47424555646). Browser QA still running at checkpoint 08 inspection; preserve the result.
- [x] Checkpoint 08: fix duplicate coastal storm light attenuation while retaining legacy behavior and lightning; add two actual Weather/HUD contract tests.
- [x] Stop cancelling running CI on newer pushes; split world and save browser QA into independent matrix jobs with distinct screenshot artifacts. Keep full suite available for local execution. New tests/build/browser results pending.
- [x] Checkpoint 09: confirm 616/616 unit tests in 64 files (run 47425448093); build failed with TS2554 in test fixture. Correct FogExp2 constructor. New CI pending.
- [x] Inspect checkpoint 07 browser failure at collider debug assertion and review seven actual screenshots. Move inventory transition after mouse-driven F3 actions to avoid pointer-lock interception; retain collider, hazard and save checks, add explicit diagnostics. This is a suspected cause until rerun.
- [x] Repository is already renamed to rsvora-bit/Tideland (same repository ID); update README and archive release links in development, add tag-to-commit archive manifest and RELEASE-AND-RENAME.md. Public Pages and complete tag inventory still require verification. No production changes.
- [x] Checkpoint 10: implement archive manifest/tag/asset verifier and fixture regression; local Node test passed with exact GitHub blob hashes. Wire verifier into archive assembly and record remote tag inventory in development CI.
- [x] Add v0.15.0 release candidate checklist and immutable archive verification limits to RELEASE-AND-RENAME.md.
- [x] Checkpoints 11–14: fix native Node archive-test discovery conflict, verify 616/616 tests, build, archive fixture and independent World/Save QA (CI #165); integrate PRs #22 → #21 → #20 by ancestry-preserving fast-forward; GitHub confirmed all three merged. Foundation CI #168 (47433693567) passed all three jobs. PR #18 remains draft; main unchanged.
- [x] Checkpoint 15: inspect all 15 screenshots from #168 (eight world, seven save); menu, loading and inventory layout visible, terrain/foliage remain visually sparse and repetitive. No measured hardware performance claim. Prepare unreleased changelog and full archive-build CI on Foundation. CI #170 passed, including all 14 historical builds and unchanged refs.
- [ ] Vegetation overhaul follows release-candidate validation; prioritize original tree silhouettes, clustered understory and biome ground cover without changing saved generation or collision identities.
- [x] Material pilot integrated with PR #21 and verified by #168; matched hardware performance comparison remains pending.
- [ ] Record baseline FPS, p95 frame time, draw calls, triangles and startup time for matched seed/quality/hardware.
- [ ] Confirm old save layouts and five slots remain intact before releasing.

Acceptance: manual, autosave and unload paths respect session save locks; normal saves still work; no save schema change; existing unit suite and build pass; browser QA passes; main/Pages remain unchanged until review.

## Project Renaissance — revised milestone order

The owner requests a complete visual and presentation redesign. Keep original Tideland identity and licensed/original art; Rust is a gameplay and quality reference, not a source of copied assets. Deliver small playable checkpoints while preserving existing save, world and gameplay contracts.

### v0.15 — Foundation & repository
Complete lifecycle QA, split narrow GameApp responsibilities and establish repeatable performance baselines. Refresh README, documentation, release presentation and screenshots from actual builds. Keep existing branch history until safe cleanup is possible. Main/Pages stays untouched during development.

### v0.16 — Interface 2.0
Redesign main menu, pause/save browser, loading screen, HUD, hotbar, inventory and crafting. Establish reusable type, color, spacing and interaction tokens; retain Czech/English localization, keyboard navigation, responsive layouts and real loading progress. Use the existing live world backdrop. Checkpoint 20 extends this work to Settings, map, Tech Tree and station panels.

### v0.17 — Graphics Overhaul
Audit textures and materials; develop original/licensed PBR sets for soil, grass, rock, wood, metal and concrete. Improve lighting, shadows, color grading and atmospheric depth. Benchmark before/after on fixed seed and matched settings. Avoid unbounded texture memory.

### v0.18 — Living World
Build on integrated world art: water, weather, wet surfaces, vegetation, landmarks and varied terrain. Proposed carry-over: finish approval and rollout of selected world-art families, profile spatial vegetation batching and distance-based LOD with hysteresis, compare coarser terrain tiles, extend KTX2 selectively, review resource ownership, and improve actual presented-frame measurement. Preserve old generation identities; opt-in new generation for layout changes. Final scope remains subject to owner approval and measured budgets.

### v0.19 — Player Experience Overhaul *(release v0.19.0)*
Owner-approved combined Player Experience Overhaul ([detailed plan](./V0.19.0-PLAYER-EXPERIENCE-PLAN.md)). Closed with the release v0.19.0; what was left moved to v0.20:
- [x] **CP00 — Development Foundation:** Branch setup, master plan, and parallel interface contracts (`docs/V0.19.0-PLAYER-EXPERIENCE-PLAN.md`).
- [x] **CP01-A — Deep Startup Diagnostics:** Isolated `performance.mark`/`measure` telemetry (`src/benchmark/startupTrace.ts`) and Apple M5 cold/warm baseline (`docs/worklog/2026-12-17/V0.19.0-CP00-CP01A-DIAGNOSTICS.md`).
- [x] **CP01-B — Startup Optimization:** Reference-counted shared procedural textures, idle-sliced `IslandMap` base build, removal of the `120 ms` tail wait and redundant loading `rAF` yields, targeted shader/`HeldItem` warmup and immediate HUD sync. Validation evidence: [CP01-B validation report](worklog/2026-12-18/V0.19.0-CP01B-VALIDATION.md). Targets unchanged (`menuReadyMs <= 5500 ms`, stretch `<= 4200 ms`).
- [x] **CP02 — Movement, Physics & Input:** Ground/slope responsiveness, input buffering, sprint/stamina curve, and Pointer Lock edge reliability.
- [x] **CP03 — Viewmodel 2.0:** New 3D arms/hands, 8 core tools (`rock`, `torch`, `hatchet`, `pickaxe`, `bow`, `spear`, `hammer`, `salvageRevolver`), and hybrid skeletal/procedural animation.
- [x] **CP04 — Spatial Audio 2.0:** Spatial panner/attenuation/occlusion mixer and curated sound pools.
- [x] **CP05 — Harvesting, Impact Feedback & Interaction:** Synchronized hit feedback, particles, weak-spot clarity, and target affordance polish.
- [x] **CP06 — Survival Experience & First 30 Minutes:** Starter shore clarity, hazard legibility, and progression pacing.
- [x] **CP07 — Graphics, Architecture & Technical Debt:** Shared procedural material registry and `GameApp` module extraction (preserving opt-in isolation of `v0.18.0` experimental art profiles).
- [x] **CP08 — Final QA & Release:** Roman played it on Windows with an RTX 5060 and approved the release; [Full Release QA](https://github.com/rsvora-bit/Tideland/actions/runs/51702768907) passed 32 of 32 jobs. Frame times on the RTX 5060 were not recorded. See the [release closure](worklog/2026-12-24/RELEASE-CLOSURE.md).

#### Left over from the v0.19 visual audit

Evidence: [visual coverage audit](worklog/2026-12-22/V0.19.0-VISUAL-COVERAGE-AUDIT.md). Items marked done are on dev; see the [phase 2 log](worklog/2026-12-22/VISUAL-POLISH-PHASE2.md).

- *(Done)* KTX2 textures in production.
- *(Done)* Authored models for the eight landmarks. The QA harbour, scrapyard and warehouse models are a starting point; they need collision and the live layouts.
- *(Done)* Drop models for the eleven placeable stations.
- Splitting the 4.1 MB main script.
- *(Done)* Puddle reflections and rain on the GPU.
- V4 sets that are still QA-only: desert, deadwood, second coast set, ground details and flowers, tree variants.
- Safe removal of Development Island assets, old trees and unused rocks from the download, after checking archives and fallbacks. About 499 of 540 MB was not loaded in one play session.
- *(Done)* UVs on V4 rocks so the QA material preview works again.
- Browser suites in CI.

#### Left over from the progression audit (2026-12-24)

Checked with a player's real first half hour and tests over all recipes; see the [final log](worklog/2026-12-24/FINAL-HOTFIX.md).

- *(Done)* Plants and animals come back. Trees, ores and island crates do not: a new world holds about 870,000 wood and 21,600 stone. Slow regrowth of forests and new salvage in old crates belong to v0.22.
- v0.20: stability of buildings, stairs, half walls, triangle foundations, removing a piece that others stand on.
- v0.21: farming, illness and salt water. Red fuel barrels come with liquid fuel for the generator; today every machine burns wood, so they would have no use.
- v0.22: swimming animals, boats, fish, tasks from the notes in the abandoned places.

#### Moved out of v0.19 — visual research

Each needs its own approval, pictures and measurement.

- Atmospheric Storm as a fourth style, and ray-marched clouds. The research is kept in history, see [branches](worklog/2026-12-23/FINAL-INTEGRATION.md#branches).
- WebGPU renderer. The game stays on WebGL2.
- Terrain without visible tiling by random hexagons. No clear repetition was found in v0.19; look again when 4K ground textures come.
- One combined post-processing pass, to save graphics time on Ultra.
- Old art generations out of the download (about 698 MB in the repository), after checking archives and fallbacks.
- Moss cushions that lie as dark ovals on snow in old saves; reeds that look blocky from very close.

### v0.20 — World & Survival Overhaul
Current plan: [seven stages with priorities, dependencies and criteria](V0.20.0-WORLD-SURVIVAL-OVERHAUL-PLAN.md). The older outline follows.

#### Building 2.0 (now stage 1)
Extend snapping and support rules, triangle foundations, stairs and half walls incrementally; preserve old structures. Expand Homestead authorization and upkeep. Test placement, collision, demolition, repair and saves.

### v0.21 — Survival 2.0
Make the first 30 minutes meaningful: starter shore, useful loot, workbench research, recycler and risk/reward at POIs. Tune food, water and resource pacing with playtests.

### v0.22 — Combat 2.0
*Weapons, armour, base defence and the Large Oil Rig were moved to v0.21 by the owner on 2026-12-27 ([scope](V0.21.0-SURVIVAL-2-PLAN.md#scope-taken-over-from-v022)).*
Improve wildlife and scavenger behavior, animations, damage feedback, base defense and progression; keep combat data-driven.

### v0.23–0.25 — Multiplayer and Renaissance
Prototype two clients, then alpha synchronization and persistence, followed by a consolidated release candidate. Keep single-player functional. These milestones are conditional on measured stability.

## Network prototype (parallel architecture track, not a release promise)
Single-player remains fully playable. Establish a transport-independent command/state boundary before networking. Prototype two clients and a server-authoritative simulation; server owns inventories, crafting, damage, structures and persistence. Use interpolation, bounded tick rates, input validation and interest management. Keep server secrets/admin actions separate from browser diagnostics. Expand player counts only after measurement.

## Release policy
Each patch: scoped feature, regression tests, production build, browser smoke, changelog, explicit save compatibility and performance comparison. No unreviewed deployment to main. Do not equate archived benchmark results with new measurements. Prefer one polished gameplay loop over many incomplete systems.

## Checkpoint 16 — compatibility gate
- [x] Confirm full archive assembly and verification on CI #170; 14 historical snapshots.
- [x] Historical browser QA and copied v0.14.1 save migration passed in #174 at 0215095 (see checkpoint 17).
- [ ] Matched hardware performance and owner's existing-save review remain separate release gates.

## Checkpoint 17 — compatibility fixture repair
- [x] Diagnose CI #172 (47448447063): validate, World QA and Save QA passed; all 14 archives built and refs unchanged; 13 historical gameplay/save checks passed. v0.14.1 fixture inventory failed because resource grants require Testing Mode, so candidate migration never ran.
- [x] Replace developer resource grants with actual historical gathering via the QA hook, assert inventory gain and resource depletion, verify saved inventory and harvested-node persistence across candidate load/save/reload. No runtime or historical tag changes.
- [x] Foundation CI #174 / 47490061831 at 0215095 passed all four jobs: 616 tests in 64 files, build, World QA, Save QA, all 14 historical browser worlds and both copied v0.14.1 slots; remote historical tags unchanged.
- [x] Define two-tier CI: ordinary dev topic branches run validate + World/Save QA, Foundation integration always runs full archive/compatibility too. Add manual workflow entry for reruns where GitHub makes it available; no publishing. Do not waive current-commit release gates.

## Checkpoint 18 — versioned Foundation release candidate (2026-12-05)

- [x] Confirm green baseline CI #174 at 0215095; preserve existing refs and public main.
- [x] Owner confirmed the isolated Vercel Foundation preview is playable; pre-bump preview source 4919696 differs from 0215095 only by an artifact packaging workflow. This is manual feedback, not a measured benchmark.
- [x] Three genuine historical save exports were received and parsed privately (v0.9.1, v0.11.0, v0.12.0). Do not commit or publish their contents. Structural inspection is not runtime migration proof.
- [x] Prepare source metadata for v0.15.0 / EA-15.0, README, changelog, in-game history, correct release links and candidate notes. Candidate date is 2026-12-05, not a claim of publication.
- [ ] Final CI on versioned candidate, including dependency audit, version metadata, World QA, Save QA and the full 14-tag archive suite.
- [ ] Review actual npm advisory report; resolve or explicitly document remaining risk before release. Do not force-upgrade dependencies blindly.
- [ ] Complete actual owner-save load/save/reload on isolated copies, and matched hardware performance comparison.
- [ ] Historical release checklist: confirm the exact integration/Pages verification record for v0.15.0. Publication itself is recorded below; do not infer candidate-specific CI, owner-save migration or matched hardware performance from the release record.
- [x] Publish v0.15.0 Foundation on 2026-12-05; release record: https://github.com/rsvora-bit/Tideland/releases/tag/v0.15.0.
- [x] Begin v0.16.0 Interface 2.0 on `dev/v0.16.0-interface` from `b71f9836f28b34af47ff12284430cd02542dbb51`; preserve 0.15.0 metadata during checkpoints.
- [x] CP21 updated `.github/workflows/tideland-ci.yml` so the full historical archive gate also runs on `dev/v0.16.0-interface`; CI #186 subsequently passed that gate on the exact candidate.

## Checkpoint 19 — Interface 2.0 first pass (2026-12-05)

- [x] Inspect the UI contracts, design notes, roadmap, five-slot save workflow, English/Czech text and existing HUD/inventory operations before changing presentation.
- [x] Redesign the live-world main menu, save browser and pause surfaces as one coastal-industrial interface; capture real before/after screenshots.
- [x] Refine HUD survival readability, active hotbar selection and inventory/crafting hierarchy while preserving settings, input and save behavior.
- [x] Keep settings, map and specialized panels functional; defer their broader visual overhaul to a later checkpoint.
- [x] Run clean install, unit suite, release metadata validation, production build and isolated menu/settings/gameplay/save browser QA. The headless browser needed explicit pointer-lock synchronization and longer physics waits; no test assertions or project QA files were changed.
- [x] Technical lead approved the checkpoint; CI #180 passed and the isolated Vercel preview responded at HTTP level. Those results do not imply an in-browser Vercel playtest.
- [x] Commit and push the checkpoint to `dev/v0.16.0-interface`; CI #180 passed. Do not push another commit while a run is active.

Release gate note: v0.16.0 remains unreleased. The Foundation release is historical context, not a version-metadata bump for this development checkpoint.

## Checkpoint 20 — Interface 2.0 second pass (2026-12-05)

- [x] Rebuild Settings navigation and controls, add a cartographic map with live position/heading and a symbol legend, and distinguish research states in the Tech Tree.
- [x] Give stations a consistent inventory/process layout without changing station or saved-state mechanics.
- [x] Improve inventory and HUD readability; verify layout at 1280×720 and 1920×1080 and HUD scales 0.8/1.45.
- [x] Capture actual production-preview screenshots for Settings, HUD, map, inventory, station and Tech Tree at both supported resolutions. CI uploads the screenshot set as a 30-day artifact.
- [x] Local npm ci, unit suite (616/616), production build, release metadata validation and 31 production-preview browser assertions passed. Menu/settings QA passed, including persistence through reload.
- [ ] Re-run the long legacy `test:tech-tree` browser flow: it timed out waiting for its early field-shirt crafting scenario. The new checkpoint browser flow verified inventory/crafting-panel availability, workbench research, research state persistence across viewport changes and station/research transitions, but not a full recipe completion/save-reload path.
- [ ] Push this single checkpoint commit and verify its CI run. Keep v0.15.0 release metadata until the final v0.16.0 candidate.

The archive-trigger limitation recorded at CP18/CP20 was fixed in CP21. CI #186 confirms the current development branch runs the historical archive gate successfully.

## Checkpoints 22–24 — Repository presentation, website and benchmark (2026-12-05)

- [x] **Checkpoint 22 — Repository & release presentation.** The immutable archive-ref backup is verified; historical release drafts and real tag-matched screenshots are prepared locally. README and screenshot provenance documentation are refreshed. No public Release, tag or Pages state is changed.
- [x] **Checkpoint 23 — Official project website.** Build a static site below `/Tideland/project/`, with source-backed snapshot data and a no-token build-time GitHub sync. Keep the existing game and `/versions/` intact; preview locally only.
- [x] **Checkpoint 24 — Benchmark System 1.0.** Extended existing telemetry, added five fixed-seed isolated camera scenes, transparent results, local history and JSON exchange; cancellation and save/settings isolation validated. SwiftShader is functional QA only; no hardware results are published.

Checkpoint implementation and validation outcomes are recorded in `docs/OVERNIGHT-PROGRESS.md` and the final `docs/OVERNIGHT-REPORT.md`.

## Checkpoint 25 — Cinematic Benchmark 2.0 & release-candidate hardening (2026-12-06)

- [x] Add separate Quick and six-scene Cinematic protocols using fixed-seed routes through the actual island, with deterministic spline camera movement, per-scene time/weather, and localized benchmark overlay.
- [x] Use unclamped animation-frame intervals for measurement, retain slow frames, invalidate severe interruption, and report renderer/timing/VSync classification without GPU-time claims.
- [x] Harden comparison compatibility, per-scene aggregation/graphs, legacy history reads, JSON import bounds and QA-only rejection. Keep results local and preserve save/settings/time/weather/camera/FOV/capture state through completion and cancellation.
- [x] Remove the website generator's exact-15-version requirement; an isolated 16-tag fixture confirms v0.16.0 resolves as newest tag, while v0.15.0 remains the newest public Release and the existing Pages paths are preserved.
- [x] Add working website Performance charts and compatibility/hardware/settings/protocol filters. Clearly label synthetic QA fixtures; public benchmark result data remains empty pending reviewed representative hardware runs.
- [x] Final local validation: 623/623 unit tests, build, release metadata, two npm audits (zero findings), benchmark functional QA, Interface (31/31), website desktop/mobile and performance QA, and 16-version generator regression passed.
- [x] Windows CP25 follow-up: local automated headless Tech Tree QA recorded 49/49 with no console errors on the requested candidate. The JSON does not embed the source SHA; see the dated addendum in `docs/CHECKPOINT-25-REPORT.md`. The earlier macOS timeout remains a historical result, not a current failure.
- [x] Verify the existing archive bundle and checksum. No origin tags, Releases, Pages, main branch or player saves were changed.
- [x] Technical review completed in CP26; CP27 consolidated later Windows evidence. CP28 then approved the review and CI #185 passed on the same game code.
- [x] Three owner-supplied saves were tested from isolated copies on Windows: v0.12.0, v0.11.0 and v0.9.1. Inventory and structures survived save/reload; original export checksum remained unchanged. See `docs/CHECKPOINT-25-REPORT.md`.
- [x] Record the −8.5% Windows static-menu difference as inconclusive: runs varied on both builds, the viewport was 2544×1345, VSync was enabled and timing used animation-frame intervals. No causal regression or gameplay/GPU baseline is established; do not publish these data.

Checkpoint 25 implementation commits: `4d48056`, `e05b91e`, `bec5f3c`. See the CP25–CP28 reports for evidence and status. At the CP27 checkpoint, public metadata remained v0.15.0; the final local candidate bump is recorded below.

## Checkpoint 27 — release readiness and evidence consolidation (2026-12-06)

- [x] Reconcile the earlier macOS Tech Tree timeout/owner-save absence with the later Windows local QA without rewriting the historical outcomes.
- [x] Record exact inventories, positions, deltas, per-save hashes, and the unchanged original-export SHA for the three real saves.
- [x] Record Windows direct comparison, Quick and Cinematic stored JSON results with renderer and timing limitations. Keep browser RAF timing distinct from GPU timing and from gameplay.
- [x] Update CP25 report, CP26 technical review, this roadmap, release candidate notes, and add `docs/CP27-RELEASE-READINESS.md`.
- [x] CI #185 passed on `c4900c9`, validating the candidate game code: Validate, both browser save scopes, Interface QA and the full historical archive gate.
- [x] Keep the unstable performance signal disclosed; no new benchmark was run for CP28. The existing Tech Tree result is 49/49 on the same game code and was not rerun.
- [x] CP28 candidate disposition: **READY WITH WARNINGS** for final approval. Keep the 15 semantic tags (v0.7.7 through v0.15.0), 13 archived branch-snapshot tags, 12 published Release records, and all historical refs unchanged. Latest public version remains v0.15.0.

## CP28 — GitHub integration and CI (2026-12-06)

- [x] Reviewed the six commits against the updated origin; verified clean tree, remote ancestry, no secrets or original saves, no dependency changes and `git diff --check`.
- [x] Pushed the reviewed branch normally. CI #185 passed on `c4900c93964702ab6b31bc3e22e29b2adb2de583`, including archive browser QA across all 15 historical semantic versions and verification that historical refs were unchanged.
- [x] Existing Tech Tree QA is documented as 49/49 on the same game code; the flow is not a separate CI job and was not repeated.
- [x] Updated CP25–CP28 conclusions for the successful CI and existing Tech Tree evidence. Performance −8.5% remains inconclusive; public benchmark result data remain empty.

## v0.16.0 candidate preparation (2026-12-06)

- [x] Prepared `0.16.0 / EA-16.0` metadata and completed release notes titled **Tideland v0.16.0 — Interface & Benchmark 2.0**.
- [x] Preserved v0.15.0 as current public release in website/public metadata; no tag, Release, merge, or Pages deployment was created.
- [ ] Final approval and a separately authorized release/publish step remain outstanding.

## CP29 — final pre-release QA (2026-12-06)

- [x] Verify exact candidate SHA `238a3fd805c5b4589a8c6efb0a7a985016e33d41` on `dev/v0.16.0-interface` and confirm exact-SHA CI #186 succeeded (5/5 jobs). The checkpoint did not rerun CI.
- [x] Run targeted Tech Tree QA on the exact candidate: 49/49 assertions, no application console errors; the headed Chrome game canvas reported WebGL 2 ANGLE / NVIDIA RTX 5060 / Direct3D 11. Preserve raw results and context under `docs/evidence/cp29/`.
- [x] Repeat v0.15.0/candidate static menu A/B on RTX 5060 with VSync off, matched seed/camera/settings, one warm-up and five 15-second measured runs per version in alternating order.
- [x] Record 242.12 vs 242.41 average callback FPS (+0.12%), 19.28 ms p95 for both, and mean 1% lows of 45.78 vs 45.30 FPS. Preserve all frame intervals and actual screenshots; do not publish these unstable benchmark results on the public site.
- [x] Disclose the strong order effect and lack of active-gameplay/GPU-timestamp measurements. The earlier −8.48% VSync-on difference was not reproduced as a stable version-specific regression; cause remains unknown.
- [x] Current candidate disposition: **READY WITH WARNINGS**. This supersedes older CP25–CP28 release-readiness snapshots; historical CI #185 records remain accurate for the earlier checkpoint.

## CP30 — release documentation and PR preparation (2026-12-06)

- [x] Update candidate release notes and changelog for CI #186, exact candidate SHA, CP29 Tech Tree hardware evidence and the qualified A/B result.
- [x] Add CP29 report plus raw QA JSON, renderer context, and actual v0.15.0/v0.16.0 game screenshots to the reviewable documentation diff.
- [x] Update release checklist and roadmap; keep v0.15.0 identified as current public release and v0.16.0 as an unpublished candidate.
- [x] Review the complete branch diff against `origin/main` for expected files, secrets, original save exports, caches/build output, and accidental metadata/publication changes. `git diff --check` passes.
- [ ] Create and review a pull request from `dev/v0.16.0-interface` to `main`; no PR or merge was performed by CP30.
- [ ] After PR review/approval, separately authorize merge, v0.16.0 tag/release, and Pages deployment. Do not treat this documentation checkpoint as authorization to publish.

## v0.16.0 publication follow-up (2026-12-07)

Published on 2026-12-06 via PR #23; immutable tag `v0.16.0` points to `6a8b66efd501abdfd157e0f6843e33960fa7e595`. CI #187 passed full QA on `7b4e8b8`; CI #188 verified the subsequent CI-only change `d3eebdd`, and CI #189/#190 passed. Pages #63 initially deployed the latest game before the tag was present. The owner confirmed the live game loads. Pages #65 subsequently succeeded; Dot reported HTTP 200 for latest and v0.16.0 archive. Archived gameplay was not separately verified. The CP29 performance limitations remain applicable.

## v0.17.0 — World Overhaul (planned)

- [x] Create the development branch from the published v0.16.0 baseline.
- [x] Audit current materials and models; document asset IDs, previews, licenses and intended uses in the selection register and material/model inventory. Two very large selected tree models remain deferred.
- [x] Record exact owner-selected asset IDs before integration; no automatic substitution.
- [x] Build isolated terrain, rock and vegetation review areas with save, world identity and collision protections.
- [x] Provide reversible water, coast, atmosphere and rendering review profiles; Roman's visual acceptance and matched hardware measurement remain pending.

### v0.17.0 delivery sequence

The detailed [delivery plan](V0.17.0-OVERHAUL-PLAN.md) and permanent [Development Island](DEVELOPMENT-ISLAND.md) specification define ownership, gates, testing and promotion into the full world. The asset register, isolated world previews, material-family pilots and multi-seed geometry compatibility are implemented as development candidates. Remaining gates: bounded `pine_tree_01` geometry intake, Roman's visual approvals, ordinary-world rollout approval, full archive/save compatibility, Windows RTX 5060 validation, matched performance evidence and separately authorized release/website work.

Static core source audit recorded in [WORLD-OVERHAUL-SOURCE-AUDIT.md](WORLD-OVERHAUL-SOURCE-AUDIT.md). Full hardware baseline and remaining inventory pending. Explicit manual archive QA routing expanded to all dev branches (execution pending). Next implementation: isolated Development Island session and deterministic fixture.

## World Overhaul progress — 12 December 2026

The active `dev/v0.17.0-world-overhaul` branch now has source-backed candidates for 62 material sets (376 verified family WebP variants), two additional pilot materials, 61 runtime material profiles, and 14 selected model candidates. Candidate families include rocks, terrain, vegetation, bark, construction, equipment and water foam. A reversible null-slot Test World preview exercises representative full-world material paths while Development Island supports individual profile review. Recent vegetation payload improvements retain verified LOD counts and source provenance. This remains development-only and does not change ordinary-world defaults.

The remaining selected-source geometry blocker is the very large `pine_tree_01` package; `fir_tree_01` now has a bounded, compressed island candidate. `LeafSet005`, `LeafSet023`, and `periwinkle_plant` are available as atlas-inspection-only previews; the leaf sets have no provider physical scale, and Periwinkle's model use is not approved. Roman's visual approval, final combined-world review, Windows RTX 5060 validation, and historical/save compatibility release gates remain outstanding. See the [dated worklog](worklog/2026-12-12/STATUS.md) and [material/model inventory](MATERIAL-MODEL-INVENTORY.md) for verified detail. Source and public versions remain at v0.16.0 / EA-16.0.

## After v0.19 — ideas from the Windows playtest (22 December 2026)

Recorded, not started. Each needs its own approval and measurement.

- Ground birds and small animals that react to the player. The candidate has distant flocks only.
- Rain drops and running water on nearby surfaces and glass; puddles that fill over time.
- Trees that shed leaves and branches in a storm, and stronger surf during it.
- Spreading paths and flattened grass where players walk.
- A choice of landing place on the map before a new game.
- One weak-spot cross per ore face: on a deep crevice the cross can still span two surfaces.
