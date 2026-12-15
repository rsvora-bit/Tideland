# Resume checkpoint — 2026-12-15 afternoon (saved for continuation)

## Repository state

- Repository worktree: `/Users/romansvora/.codex/worktrees/v018/Tideland-cp05-integrated-prep`
- Local branch: `codex/cp05-integrated-prep`
- Latest local source/QA build SHA: `e53eb2e3f61eaedf4429f0a4c812fd29c22a035f` (`test(cp03): wait for stable matched camera poses`).
- Local latest committed source before save: `ae8cf15` (`feat(cp03): add conservative vegetation geometry candidates`). The local checkpoint branch is `codex/cp05-integrated-prep`; it is not pushed.
- The saved A/B harness requires matched close/medium/distant pairs for both assets, identical build/camera/canvas/settings/weather/time, exact per-LOD triangle budgets, and a final six-pair manifest. Its headed run passed on exact QA build `e53eb2e…`: 41 captures, six A/B pairs, Apple M5 / ANGLE Metal, and zero console/page errors. The host returned `WrongDocumentError` on actual Pointer Lock acquisition/reacquisition; the harness recorded that host limitation and continued remaining assertions.
- Verified remote canonical branch HEAD: `a61afb9d77ea222a9d31ebc65e3817c88b94edd4`
- The local branch contains remote `a61afb9` plus local docs commits `dd41049`, `491a1ea`, `32f5e25`, and candidate commit `ae8cf15`.
- Optimized model bundles and metadata are committed in `ae8cf15`. Exact-build evidence and the A/B gallery are local/ignored at `/Users/romansvora/.codex/worktrees/v018/Tideland-cp05-integrated-prep/outputs/day-sprint/2026-12-15/cp03-vegetation-exact-e53eb2e/`. The prior `cp03-vegetation-approval-gallery/` remains historical and must not be used for approval.
- No local server/browser process remains running. The CI run is remote and cannot be interrupted by this worktree.
- Focused validation on the completed harness: `node --check scripts/development-island-qa.mjs`, `git diff --check`, and `npx vitest run tests/vegetation-spatial.test.ts tests/development-material-manifest.test.ts` (16/16 pass). These do not replace the required headed browser run.
- No changes have been pushed. Check `git rev-parse HEAD` and `git status` before the next checkpoint. The exact-build vegetation capture harness is locally validated; production approval and real Pointer Lock remain open.

## Exact pending CI

- CI run #349, ID `49556960636`, URL https://github.com/rsvora-bit/Tideland/actions/runs/49556960636
- Tested SHA `a61afb9d77ea222a9d31ebc65e3817c88b94edd4`.
- Run completed with SUCCESS: `changes`, `Quick CI`, production build, QA build, Development Island world, Material Shared, six material shards and honest CI summary all passed. Other subsystem jobs were skipped by path routing, not counted as passes.
- Next command from the repo worktree:
  `python3 -c 'import json,urllib.request; d=json.load(urllib.request.urlopen("https://api.github.com/repos/rsvora-bit/Tideland/actions/runs/49556960636/jobs")); [print("{}: {}/{}".format(j["name"],j["status"],j.get("conclusion"))) for j in d["jobs"]]'`
- Immediately before a permitted push, check `git ls-remote origin refs/heads/dev/v0.18.0-living-world`; expected value must still be `a61afb9…`. If different, stop and preserve local work.

## Completed / validated

- CP03 telemetry assertion fix `ff205a1`; exact-SHA CI #346 passed.
- CP04 reversible terrain tile experiment; exact Apple M5/ANGLE Metal route parity 12/12. The default renderer remains original. CI #348 passed after docs whitespace correction `11cc19c`.
- CP05 decoded mip memory estimate correction is remotely integrated in `a61afb9`; focused 18/18 tests, full 762/762 tests across 87 files, TypeScript, production build, KTX2 verification and production QA-bridge exclusion passed locally.
- CP03 vegetation three-seed QA passed on exact source build `a61afb9` for seeds 731942, 314159 and 42; zero browser/WebGL errors. Evidence: `/Users/romansvora/.codex/worktrees/v018/Tideland-cp05-integrated-prep/outputs/day-sprint/2026-12-15/cp03-three-seed-metal/`.
- CP03 tree_small_02 and shrub_01 optimized geometry candidates remain isolated pending visual approval. Recovered matched-view captures and manifest are staged locally for review at `outputs/day-sprint/2026-12-15/cp03-vegetation-approval-gallery/index.html`; see caveat in page that the camera height drifted between pair captures.
- CP03 canopy shadow probe found `Environment.setQuality()` enables crowns/masses to cast shadows at Ultra. Same-seed/same-camera/shadow-toggle browser captures on Apple M5 showed expected shadows with toggle on and zero browser errors. Unequal GPU sample windows make timing comparison invalid; no change or performance claim made. See `CP03-CANOPY-SHADOW-PROBE.md` and `/tmp/tideland-cp03-canopy-on-off/`.
- CP08 manual Pointer Lock verification procedure is in `CP08-POINTER-LOCK-MANUAL.md`; host returns WrongDocumentError on a blank page too, so genuine pointer lock remains a manual owner gate.

## Remaining work / next executable actions

1. Commit the QA findings and evidence link; the harness and exact-build captures are locally validated but not pushed yet.
2. Continue remaining CP03 gates: repeat-run deterministic parity, AI line-of-sight, save/reload, visual candidate approval, canopy-shadow prototype and distant impostor pilot.
3. Before pushing a coherent CP03 candidate bundle, verify remote HEAD, no required CI is active, and push only by normal fast-forward to the canonical branch.
4. Continue CP04–CP08 per the official plan; CP09 remains excluded.

## Shutdown/resume note

The headed QA server/browser exited cleanly. Resume in `/Users/romansvora/.codex/worktrees/v018/Tideland-cp05-integrated-prep`, inspect `git status --short --branch`, then continue with the first action above. The experiment is local only; do not push until relevant validation and dependency gates pass and the remote HEAD is rechecked.

## Safety state

No main/tag/Release/save/world-generation/default-material changes were made. No force push, new remote branch, release, or deployment was performed. Keep all geometry/material experiments opt-in pending Roman's review.
