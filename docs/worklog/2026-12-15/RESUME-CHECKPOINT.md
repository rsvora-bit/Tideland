# Resume checkpoint — 2026-12-15 afternoon (saved for continuation)

## Active continuation (19:47 CET; supersedes the older snapshot details below)

- Local worktree: `/Users/romansvora/.codex/worktrees/v018/Tideland-cp05-integrated-prep`; branch `codex/cp05-integrated-prep`; committed HEAD before this resume refresh: `5019924167611e7e0f20ba5c6aa50e1c44a6421a`; CP08 source and QA assertions are in `b94ab66`, followed by documentation commits `858d8c6`, `be6f283` and `5019924`. CP03 LOS and tree-culling QA used the QA build at `858d8c6`; the new evidence/resume synchronization is currently uncommitted.
- Canonical remote `dev/v0.18.0-living-world`: `2ab2b93ba4f1154ad3f67419f966c9e977dbf437`.
- CI #350 (`49608770328`, [Actions](https://github.com/rsvora-bit/Tideland/actions/runs/49608770328)) is still `in_progress` on exact SHA `2ab2b93...`; validate and both builds succeeded, but Development Island world/rendering/vegetation and shared + six material jobs were still running at last check. Do not push while those required jobs are active.
- CP04 repeated exact-SHA M5/Metal QA passed 12/12 variant-route checks on `a656b70`; the performance result remains inconclusive (mixed RAF, dropped GPU timer windows). Original terrain remains default. See `CP04-REPEATED-TERRAIN-PERFORMANCE.md`.
- CP08 accessibility fix: world material preview, material palette and static-prop toggles now synchronize `aria-pressed`. Headed Chrome 159 on Apple M5 / ANGLE Metal gallery scope passed the new active/inactive assertions, loads all 61 candidate materials, restores cache references and preserves save/settings bytes. Evidence: ignored `test-results/development-island-gallery/`; details in `CP08-ACCESSIBLE-PREVIEW-TOGGLES.md`.
- CP08 Pointer Lock remains unverified because the harness reports `WrongDocumentError` on this host and skips it explicitly. It is not a PASS.
- Additional CP03 functional gate: `TIDELAND_QA_SCREENSHOTS=0 node scripts/qa-server.mjs --mode=vite --port=5173 --log=/tmp/tideland-cp03-los-preview.log -- node scripts/wildlife-los-qa.mjs` passed on the QA build at `858d8c6`: a tree occluded wolf perception/attack and the wolf resumed pursuit after a clear lane was restored; zero browser/WebGL errors.
- CP03 tree-culling functional QA also passed on `858d8c6`: full 1,500-tree coverage at 64/128/256 m, LOD and harvest/fall/compaction checks, zero browser/WebGL errors. Exact JSON is `test-results/tree-culling/vegetation-qa.json`. Both checks used SwiftShader; neither is hardware performance evidence.
- Current local validation: QA and production builds passed (existing bundle-size advisory); 23 focused tests passed; full suite 765/765 across 87 files; production QA-bridge check passed through the preview server; `node --check` and `git diff --check` passed. Node 24.18.0/npm 12.0.1 are installed; Node 22 was not found.
- Active task list: [x] CP04 repeated QA; [x] CP08 accessible gallery toggle state; [x] targeted + full unit/build/browser checks; [x] CP03 wildlife tree-occlusion LOS QA; [x] CP03 tree-culling + harvest lifecycle QA; [ ] evaluate CI #350; [x] commit CP08 source and QA work as `b94ab66`; [ ] commit final resume synchronization; [ ] continue CP03–CP08 independent implementation, keep Roman's visual approval gates open.
- Work only from this worktree. There are no local QA servers/browser processes left running. The older continuation and repository details below are historical context, not a newer status.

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
