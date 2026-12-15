# Resume checkpoint — 2026-12-15 afternoon

## Repository state

- Repository worktree: `/Users/romansvora/.codex/worktrees/v018/Tideland-cp05-integrated-prep`
- Local branch: `codex/cp05-integrated-prep`
- Local latest source commit: `ae8cf15` (`feat(cp03): add conservative vegetation geometry candidates`); current worktree has pending status-only documentation edits.
- Verified remote canonical branch HEAD: `a61afb9d77ea222a9d31ebc65e3817c88b94edd4`
- The local branch contains remote `a61afb9` plus local docs commits `dd41049`, `491a1ea`, `32f5e25`, and candidate commit `ae8cf15`.
- Optimized model bundles and metadata are committed in `ae8cf15`; current uncommitted changes are status/roadmap docs only. `outputs/day-sprint/2026-12-15/cp03-vegetation-approval-gallery/` is ignored local evidence and historical pending replacement.
- No local server/browser process remains running. The CI run is remote and cannot be interrupted by this worktree.
- No source change is currently staged or pending.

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

1. Commit status-only documentation to restore a clean tree, then build and test the exact SHA in headed Apple M5 Chrome; candidate provenance verifiers and 6/6 manifest tests passed on `ae8cf15`.
2. Replace historical gallery evidence with matched close/medium/distant captures from the clean candidate SHA and run the relevant Development Island vegetation checks.
3. Continue remaining CP03 gates: repeat-run deterministic parity, AI line-of-sight, save/reload, visual candidate approval, canopy-shadow prototype and distant impostor pilot.
4. Before pushing a coherent CP03 asset/gallery commit, verify remote HEAD remains `a61afb9`, no required CI is active, and only the canonical branch receives the fast-forward.
5. Continue CP04–CP08 per the official plan; CP09 remains excluded.

## Safety state

No main/tag/Release/save/world-generation/default-material changes were made. No force push, new remote branch, release, or deployment was performed. Keep all geometry/material experiments opt-in pending Roman's review.
