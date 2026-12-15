# Resume checkpoint — 2026-12-15 afternoon (saved for continuation)

## Active continuation (20:27 CET; supersedes the older snapshot details below)

- Local worktree: `/Users/romansvora/.codex/worktrees/v018/Tideland-cp05-integrated-prep`; branch `codex/cp05-integrated-prep`; latest committed HEAD `083944572dbf6c7c428fea976836f720118584fb`. Tree save/reload QA is committed at `5646720`; terrain timer QA cadence and results are `fd3f739`, `7d2caeb`, `3e81273`. Exact-SHA M5/Metal CP04 run on `7d2caeb` passed 12/12 parity checks and had 36/36 valid GPU windows; terrain tiles showed no consistent benefit, so Original remains default.
- Canonical remote `dev/v0.18.0-living-world`: `2ab2b93ba4f1154ad3f67419f966c9e977dbf437`.
- CI #350 (`49608770328`, [Actions](https://github.com/rsvora-bit/Tideland/actions/runs/49608770328)) remains `in_progress` on exact SHA `2ab2b93...`; validate/builds, Development Island jobs, shared materials and shards 1/6, 2/6, 3/6, 5/6 and 6/6 succeeded; shard 4/6 remained active at 20:04 CET. Do not push while a required shard runs.
- CP04 repeated exact-SHA M5/Metal QA passed 12/12 variant-route checks on `a656b70`. The lower-rate rerun on `7d2caeb` produced valid GPU p50/p95 for every route: candidates were slower in center/forest-edge, coastal measurements were near Original, and RAF remained mixed/refresh-capped. Original terrain remains default. Evidence: `outputs/day-sprint/2026-12-15/cp04-repeated-m5-lower-rate-16/`; report `CP04-REPEATED-TERRAIN-PERFORMANCE.md`.
- CP08 accessibility fix: world material preview, material palette and static-prop toggles now synchronize `aria-pressed`. Headed Chrome 159 on Apple M5 / ANGLE Metal gallery scope passed the new active/inactive assertions, loads all 61 candidate materials, restores cache references and preserves save/settings bytes. Evidence: ignored `test-results/development-island-gallery/`; details in `CP08-ACCESSIBLE-PREVIEW-TOGGLES.md`.
- CP08 Pointer Lock remains unverified because the harness reports `WrongDocumentError` on this host and skips it explicitly. It is not a PASS.
- Additional CP03 functional gate: the wildlife LOS test passed on QA build `858d8c6` in headed Chrome 159 with actual Apple M5 / ANGLE Metal. The trunk occluded wolf attack, clearing the line restored pursuit, and there were zero browser/WebGL errors. The QA script now has an opt-in headed mode that verifies the Metal renderer. Details in `CP03-TREE-CULLING-QA.md`; run log `/tmp/tideland-cp03-los-metal.log`.
- CP03 tree-culling functional QA passed for seeds `731942` and `314159` with SwiftShader and seed `42` with headed Apple M5 / ANGLE Metal. All passed the 1,500-tree, 64/128/256 m cell coverage, authored LOD, harvest/fall/compaction, and zero-error assertions. Seed 314159 initially exposed a stale-read in the test after its fixed 380 ms delay; the corrected harness waits up to 15 seconds for the actual LOD1 state and retains the exact assertion. A second seed 42 M5 run on build `28b2e09` also passed normal save/reload with exact tree ID/position, seed, revision, and depleted resource state preserved. JSON evidence is under ignored `outputs/day-sprint/2026-12-15/cp03-tree-culling-regression/`. This is functional QA, not comparative performance evidence.
- CP06 candidate foam tuning is locally committed as `28b2e09`; production and QA builds passed, and exact-build headed M5/Metal Rendering QA passed 23 captures. Matched calm/storm coast captures show the foam more visibly; Original, reset, safe exit, save/settings isolation all passed. Optional exact-build probe `0839445` collected six valid M5 GPU windows: median p50 was 16.915 ms Original / 17.253 ms Candidate (+2.0%); p95 19.426 / 21.123 ms (+8.7%), with equal draw/triangle counts and refresh-capped RAF. This is a narrow static coast probe, not a whole-game performance claim. Evidence: `outputs/day-sprint/2026-12-15/cp06-foam-perf-m5-final/`; report `CP06-COASTAL-FOAM-CANDIDATE.md`. Candidate remains Development Island-only pending Roman approval.
- Current local validation: QA and production builds passed earlier (existing bundle-size advisory); 23 focused tests passed; full suite 765/765 across 87 files; production QA-bridge check passed through the preview server. Current follow-up also passed headed M5 tree-culling seed 42, seed 314159 SwiftShader, `node --check scripts/tree-culling-qa.mjs`, and `git diff --check`. Node 24.18.0/npm 12.0.1 are installed; Node 22 was not found.
- Active task list: [x] CP04 64/128/256 parity and M5 GPU evaluation; [x] CP08 accessible gallery toggle state; [x] CP03 wildlife tree-occlusion LOS QA on Apple M5 Metal; [x] CP03 tree-culling + harvest lifecycle QA across three seeds; [x] CP03 isolated save/reload parity on Apple M5; [x] CP06 foam tune, M5 rendering QA and six-window GPU probe; [x] CP03 vegetation helper unit tests 6/6 and full suite 771/771; [x] CP03 save/reload QA/documentation committed; [ ] evaluate CI #350; [ ] proceed with remaining CP03/05/06/07/08 scoped engineering and retain Roman visual-approval gates.
- No QA server/browser process remains running. Work only from this worktree. The older continuation and repository details below are historical context, not a newer status.

## Continuation update (19:24 CET)

- Current local HEAD: `3b03ed85927d38c0ce7d08080b14b10d826424dc`; local branch `codex/cp05-integrated-prep`. Remote canonical HEAD remains `2ab2b93ba4f1154ad3f67419f966c9e977dbf437`.
- CI #350 for exact remote SHA `2ab2b93…` remains `in_progress`; do not push while required jobs are active.
- CP03 follow-up commit `c4ac311` adds a QA assertion for wind-shadow depth-material bindings on selected candidate foliage. Focused 28/28 tests, TypeScript, QA build and headed Apple M5/ANGLE Metal Development Island vegetation QA passed on that exact source; Pointer Lock still returns the documented host `WrongDocumentError`.
- CP04 local measurement tool is committed in `4b40b14` (three repeated RAF/GPU windows, VSync-off setting, bounded GPU timer sampling) and `0acf0fd` enables terrain-tile query variants in explicit QA builds while keeping ordinary production disabled. Targeted tests: 17/17; TypeScript and QA build passed.
- CP04 first complete exact-SHA capture run on `0acf0fd` correctly rejected parity at `64/forest-edge`: camera position matched but orientation differed after UI input, demonstrating the route wasn't fully stabilized. The harness reapplies a fixed camera after two rendered frames in `c0b8140`, with the original strict quaternion tolerance retained.
- Exact-SHA headed QA on `a656b70` **passed 12/12 variant-route combinations** on Apple M5 / ANGLE Metal. The tool requires three stable camera samples and verifies the pose remains unchanged through sampling; original strict parity tolerances remain intact.
- RAF results were mixed (64 m close to original in center, lower at forest edge; 128/256 lower in sampled routes) and display/browser-scheduling limited. GPU timer support was reported, but dropped queries invalidate most windows. Three candidate coast windows had valid GPU p50/p95 samples, but original coast GPU windows were invalid too; no matched GPU conclusion is possible. Original renderer remains default.
- Detailed results and the exact per-route table: `docs/worklog/2026-12-15/CP04-REPEATED-TERRAIN-PERFORMANCE.md`. Evidence: `outputs/day-sprint/2026-12-15/cp04-repeated-m5-a656b70/` (JSON, 12 screenshots, contact sheet). Earlier failed attempts remain in adjacent output directories and contain their failure JSON.
- Runtime uses Node `v24.18.0` / npm `12.0.1`; this worktree has no detected local Node 22 installation. Builds/tests have passed under the available runtime, but this differs from the project's earlier Node 22 target.
- The asset verifier `npm run test:development-material-assets` succeeded: 334 selected surface variants across 55 materials, 18 KTX2 variants across rock-01 and ground-085. A subsequent guessed standalone script path `scripts/verify-development-ktx2.mjs` does not exist; its error is not an asset-verifier failure. KTX2 structural/provenance checks are included in the successful verifier.
- Full local validation after CP04: `npm test` **765/765 tests across 87/87 files**; `npm run build` passed (Vite reports the existing large-chunk advisory); `node scripts/verify-release-metadata.mjs` passed; `npm audit` and `npm audit --omit=dev` both report 0 vulnerabilities; production QA-bridge smoke passed with the preview server; asset verifier passed as above. The first QA-bridge invocation without a server failed connection and is not counted.
- No `toktx`, `basisu`, or `ktx` executable and no original Ground056/Foam source files were found in this worktree's temporary source locations. Do not synthesize KTX2 provenance from derived WebP maps. Selective KTX2 expansion remains blocked on a verified encoder/source chain.
- Next: continue CP05–CP08 independent implementation work, respecting asset approval and world/save invariants. CP04 is visually/parity validated but performance-inconclusive; original remains default. Do not push while CI #350 runs.

## Repository state

- Repository worktree: `/Users/romansvora/.codex/worktrees/v018/Tideland-cp05-integrated-prep`
- Local branch: `codex/cp05-integrated-prep`
- Latest local source/QA build SHA: `e53eb2e3f61eaedf4429f0a4c812fd29c22a035f` (`test(cp03): wait for stable matched camera poses`).
- CP03 candidate source commit `ae8cf15` is now contained in remote `2ab2b93`; current local-only commits after that remote tip are listed in the continuation entry above.
- The saved A/B harness requires matched close/medium/distant pairs for both assets, identical build/camera/canvas/settings/weather/time, exact per-LOD triangle budgets, and a final six-pair manifest. Its headed run passed on exact QA build `e53eb2e…`: 41 captures, six A/B pairs, Apple M5 / ANGLE Metal, and zero console/page errors. The host returned `WrongDocumentError` on actual Pointer Lock acquisition/reacquisition; the harness recorded that host limitation and continued remaining assertions.
- Verified remote canonical branch HEAD at continuation: `2ab2b93ba4f1154ad3f67419f966c9e977dbf437`.
- The local branch descends from remote `2ab2b93`; local follow-up commits after that SHA are intentionally not pushed while CI #350 is active.
- Optimized model bundles and metadata are committed in `ae8cf15`. Exact-build evidence and the A/B gallery are local/ignored at `/Users/romansvora/.codex/worktrees/v018/Tideland-cp05-integrated-prep/outputs/day-sprint/2026-12-15/cp03-vegetation-exact-e53eb2e/`. The prior `cp03-vegetation-approval-gallery/` remains historical and must not be used for approval.
- No local server/browser process remains running. The CI run is remote and cannot be interrupted by this worktree.
- Focused validation on the completed harness: `node --check scripts/development-island-qa.mjs`, `git diff --check`, and `npx vitest run tests/vegetation-spatial.test.ts tests/development-material-manifest.test.ts` (16/16 pass). These do not replace the required headed browser run.
- After the exact-build browser QA: `npm test` passed **762/762 tests across 87/87 files**; `npm run build` passed on local HEAD `1fe664f` with the existing Vite large-bundle advisory; `scripts/check-no-qa-bridge.mjs` passed against that ordinary production build; `npm run verify:tree-small-02` and `npm run verify:shrub-01` passed with provenance, CC0, original source SHA and four LOD budgets; `git diff --check` passed.
- Production QA-bridge smoke used `scripts/qa-server.mjs` in Vite preview mode and returned PASS (no bridge and no console/page errors). The separate preceding attempt against a QA build was an invalid invocation (no server at port 4173) and is not counted as a test result.
- CP03 candidates were pushed in the normal fast-forward to `2ab2b93`; no follow-up commit has been pushed. CI #350 for exact SHA `2ab2b93` is currently `in_progress`. The earlier #349/#348/#346 pass and #347/#345 failures are historical; inspect the exact new run before any later push. Production visual approval and real Pointer Lock remain open.

## Prior completed CI #349 (historical)

- CI run #349, ID `49556960636`, URL https://github.com/rsvora-bit/Tideland/actions/runs/49556960636
- Tested SHA `a61afb9d77ea222a9d31ebc65e3817c88b94edd4`.
- Run completed with SUCCESS: `changes`, `Quick CI`, production build, QA build, Development Island world, Material Shared, six material shards and honest CI summary all passed. Other subsystem jobs were skipped by path routing, not counted as passes.
- The next/current remote validation is CI #350 at `https://github.com/rsvora-bit/Tideland/actions/runs/49608770328`, tested SHA `2ab2b93ba4f1154ad3f67419f966c9e977dbf437`; its latest known state is in progress. Do not push another SHA before it completes.
- To inspect job status:
  `python3 -c 'import json,urllib.request; d=json.load(urllib.request.urlopen("https://api.github.com/repos/rsvora-bit/Tideland/actions/runs/49556960636/jobs")); [print("{}: {}/{}".format(j["name"],j["status"],j.get("conclusion"))) for j in d["jobs"]]'`
- Immediately before a later permitted push, check `git ls-remote origin refs/heads/dev/v0.18.0-living-world`; the expected value at present is `2ab2b93…`. If it has changed, stop and preserve local work.

## Completed / validated

- CP03 telemetry assertion fix `ff205a1`; exact-SHA CI #346 passed.
- CP04 reversible terrain tile experiment; base exact Apple M5/ANGLE Metal route parity 12/12. New repeated QA on exact `a656b70` passed 12/12 routes/configurations; RAF was mixed and most GPU timer windows invalid because of dropped queries. Original remains default. CI #348 passed after docs whitespace correction `11cc19c`.
- CP05 decoded mip memory estimate correction is remotely integrated in `a61afb9`; focused 18/18 tests, full 762/762 tests across 87 files, TypeScript, production build, KTX2 verification and production QA-bridge exclusion passed locally.
- CP03 vegetation three-seed QA passed on exact source build `a61afb9` for seeds 731942, 314159 and 42; zero browser/WebGL errors. Evidence: `/Users/romansvora/.codex/worktrees/v018/Tideland-cp05-integrated-prep/outputs/day-sprint/2026-12-15/cp03-three-seed-metal/`.
- CP03 tree_small_02 and shrub_01 optimized geometry candidates remain isolated pending visual approval. Fresh matched captures, contact sheet and manifest are at `outputs/day-sprint/2026-12-15/cp03-vegetation-exact-e53eb2e/index.html`; the historical gallery remains invalid for these geometry hashes.
- CP03 canopy shadow probe found `Environment.setQuality()` enables crowns/masses to cast shadows at Ultra. Same-seed/same-camera/shadow-toggle browser captures on Apple M5 showed expected shadows with toggle on and zero browser errors. Unequal GPU sample windows make timing comparison invalid; no change or performance claim made. See `CP03-CANOPY-SHADOW-PROBE.md` and `/tmp/tideland-cp03-canopy-on-off/`.
- CP08 manual Pointer Lock verification procedure is in `CP08-POINTER-LOCK-MANUAL.md`; host returns WrongDocumentError on a blank page too, so genuine pointer lock remains a manual owner gate.

## Remaining work / next executable actions

1. CI #350 must finish and be evaluated before any push.
2. Continue CP03 AI LOS/save parity, safe canopy pilot and distant impostor feasibility; do not mark owner visual review complete.
3. CP04 is performance-inconclusive; investigate timer queue drops only if a concrete safe sampling fix is available.
4. Continue CP05–CP08 independent implementation; CP09 remains excluded.

## Shutdown/resume note

The headed QA server/browser exited cleanly. Resume in `/Users/romansvora/.codex/worktrees/v018/Tideland-cp05-integrated-prep`, inspect `git status --short --branch`, and check CI #350. Preserve local-only follow-ups until required CI and exact remote HEAD gates are satisfied.

## Safety state

No main/tag/Release/save/world-generation/default-material changes were made. No force push, new remote branch, release, or deployment was performed. Keep all geometry/material experiments opt-in pending Roman's review.
