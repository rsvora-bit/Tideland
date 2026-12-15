# Resume checkpoint — 2026-12-15 afternoon

## Repository state

- Repository worktree: `/Users/romansvora/.codex/worktrees/v018/Tideland-cp05-integrated-prep`
- Local branch: `codex/cp05-integrated-prep`
- Local HEAD: `491a1eab5fbfd7d71311e66bc7155e8032fb2337`
- Verified remote canonical branch HEAD: `a61afb9d77ea222a9d31ebc65e3817c88b94edd4`
- The local branch contains remote `a61afb9` plus local documentation commits `dd41049` and `491a1ea`.
- Newly added/edited but not yet committed: `docs/worklog/2026-12-15/STATUS.md`, `docs/worklog/2026-12-15/CP03-CANOPY-SHADOW-PROBE.md`, this file. `outputs/day-sprint/2026-12-15/cp03-vegetation-approval-gallery/` is ignored local evidence.
- No local server/browser process remains running. The CI run is remote and cannot be interrupted by this worktree.
- No source change is currently staged or pending.

## Exact pending CI

- CI run #349, ID `49556960636`, URL https://github.com/rsvora-bit/Tideland/actions/runs/49556960636
- Tested SHA `a61afb9d77ea222a9d31ebc65e3817c88b94edd4`.
- Last checked: changes, Quick CI, production build and QA build passed. Development Island world and six material jobs were still in progress. Do not push another commit until these required jobs conclude.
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

1. Recheck CI #349. If still running, continue local read-only review; do not push.
2. When #349 concludes, inspect all required job conclusions and the overall run result. If success and remote HEAD is unchanged, commit the currently pending worklog/gallery index changes, then push local docs commits and the new docs commit with a normal fast-forward. If failed, diagnose exact job/log first.
3. Resume CP03 only with a targeted task supported by evidence: (a) matched capture harness to isolate alpha-canopy shadow behavior/cost, or (b) implement a small distant vegetation impostor pilot if approved source assets/tooling are already available. Do not globally enable new shadow geometry.
4. Remaining CP03 gates: repeat-run deterministic parity, AI line-of-sight, save/reload; visual candidate approval; canopy-shadow prototype; impostor pilot.
5. Continue remaining CP06–CP08 only after choosing discrete, reversible scope from the official roadmap. Do not start CP09.

## Safety state

No main/tag/Release/save/world-generation/default-material changes were made. No force push, new remote branch, release, or deployment was performed. Keep all geometry/material experiments opt-in pending Roman's review.
