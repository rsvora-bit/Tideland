# Overnight World Overhaul — live status

Window: 2026-12-11 21:47–2026-12-12 09:30 CET  
Branch: `dev/v0.17.0-world-overhaul`  
Public baseline: v0.16.0 (`6a8b66efd501abdfd157e0f6843e33960fa7e595`)

## Current state

- Starting SHA: `1747697d5176f6f8d5408b8fd78f2f82917adb40`; baseline tracking commit: `8aaa698d82dfb45b87f73e262a32d9150c8a8293`.
- Local checkout fast-forwarded from a clean ancestor (`1bd7b6587253d53079edb3a5fe63c1c64101db93`), 0 local-only commits and 21 remote commits; working tree was clean before update.
- CI #230 (`48354860574`) passed Validate, World/Save, Interface and all three Development Island scopes. `archive-build-qa` was skipped by the normal development-branch route; it is not counted as passed.
- CP28 integration geometry and collision run `48354860531` passed both jobs.
- `qa-fix/v0.17-overnight-ci` was not present at baseline. Existing QA branches were preserved.
- Initial machine report: arm64, macOS 27.2.1, Chrome 158.0.8127.108. Project commands use Node 22.21.1/npm 10.9.4 at `/tmp/node-v22.21.1-darwin-arm64`; system Node 24/npm 12 are not used. Actual WebGL backend will be recorded from the browser before hardware claims.

## Work packages

| Report | Status | Started SHA | Current result |
| --- | --- | --- | --- |
| 00 baseline | PASS | `1747697` | Checkout, instructions and starting CI reviewed |
| 01 rock parity | PASS | `8aaa698` | Exact v0.16.0 parity passed on 3 seeds using headed Chrome / Apple M5 Metal; matched A/B screenshots and collision QA passed |
| 02 KTX2 pilot | PASS (owner review pending) | `4018764` | 18 provenance-checked KTX2 maps; all 6 sets transcode/upload on Apple M5 ASTC; fallback, disposal and save/settings isolation pass |
| 03 rock materials | PASS locally; owner review pending | `4018764` | Five owner-selected rock IDs / 30 WebP outputs; actual-surface A/B and all 4 requested quality levels passed; CP30 general CI had a material-scope failure, then CP31 general CI passed the full material scope |
| 04 terrain materials | PASS locally; owner review pending | `15969ed` | Three selected soil IDs / 18 WebP outputs; full browser material scope and 662 unit tests passed; commit `d5ef588` |
| 05 vegetation | REVIEW REQUIRED | `d5ef588` | CP32 fern_02 candidate on island; follow-up `db00689` corrects forest teleport from submerged shore to dry temperate biome, updates layout v2, adds deterministic/biome QA; 663 unit tests + clean M5 vegetation QA pass; owner visual approval still pending because surrounding foliage overlaps sample |
| 06 structures and props | REVIEW REQUIRED | `c3a80c1` | Source commit `c3a80c1`; inventoried 31 GLBs and 31 collision proxies; remaining model candidates are catalog-only; no new sources integrated |
| 07 ocean and rendering | REVIEW REQUIRED | `c3a80c1` | Existing R1–R5 remain reversible; owner visual approval and M5 whole-world profiling pending |
| 08 world integration | REVIEW REQUIRED | `c3a80c1` | CP29–CP32 externally sourced variants remain Development Island only; production-world promotion requires owner review |
| 09 Mac performance | REVIEW REQUIRED | `58798f9` | 3 Quick + 3 Cinematic runs completed at normal six-scene durations on Apple M5 / Chrome; all valid but RAF/VSync 60 Hz capped and recorded as hardware-unverified; no comparative baseline claim |
| 10 final QA | IN PROGRESS | — | Final exact-SHA validation pending; historical archive checks not repeated |

## Confirmed CI since baseline

- CP28 parity/geometry run [48875286416](https://github.com/rsvora-bit/Tideland/actions/runs/48875286416) — PASS.
- CP28 integration geometry/collision run [48878786256](https://github.com/rsvora-bit/Tideland/actions/runs/48878786256) — PASS.
- CP29 Tideland CI [48878786191](https://github.com/rsvora-bit/Tideland/actions/runs/48878786191) was cancelled when the next authorized family commit superseded it; its CP28 integration [48878786256](https://github.com/rsvora-bit/Tideland/actions/runs/48878786256) passed.
- CP30 general run [48881425829](https://github.com/rsvora-bit/Tideland/actions/runs/48881425829) — FAILURE in `development-island-qa (material, 60)` after ~43 minutes; Validate, World, Save, Interface and Rendering jobs passed. The log endpoint is not available anonymously; root cause remains unconfirmed.
- CP30 geometry/collision run [48881425884](https://github.com/rsvora-bit/Tideland/actions/runs/48881425884) — PASS.
- CP31 general run, exact SHA `d5ef58860f45940648bc13d200d1a8016252b00e`, [48882767124](https://github.com/rsvora-bit/Tideland/actions/runs/48882767124) — all executed jobs PASS, including material/world/rendering/save/interface/validate; `archive-build-qa` skipped by the development branch route.
- CP31 geometry/collision run [48882767141](https://github.com/rsvora-bit/Tideland/actions/runs/48882767141) — both jobs PASS.

## Latest exact-SHA CI

- CP32 pushed SHA `c3a80c1c0d857c794f2822a59561a31a5da21cbf`: Tideland CI [#48948035969](https://github.com/rsvora-bit/Tideland/actions/runs/48948035969) — Validate, Save (both matrix jobs), World, Interface and Rendering PASS; Development Island Material QA still IN PROGRESS at 2026-12-12 09:26 CET. `archive-build-qa` is SKIPPED on this branch route, not passed.
- CP28 geometry/collision [#48948035911](https://github.com/rsvora-bit/Tideland/actions/runs/48948035911) — geometry and collision both PASS.

- Local follow-up `db00689eb93a3dcf1ac1a43d62ece2d57b0921ad` corrects the Development Island forest placement and adds a dry-temperate-biome assertion. It is not yet pushed while CI #236 is still running; after that run finishes, evaluate it and push only if the remote HEAD is still `c3a80c1c0d857c794f2822a59561a31a5da21cbf`.

## Remaining verification

- The clean-production forest A/B diagnostic uncovered and locally corrected the submerged-zone issue. New captures use the corrected dry temperate forest, but the current legacy trees/grasses overlap the small fern samples; owner visual acceptance remains pending. Ordinary-world generation is unaffected.
- `npm run verify:fern-02`, release metadata verification, `git diff --check`, the focused archive-identity unit test, CP32 662-test unit suite, build, audits, material/world assets checks, and headed M5 vegetation QA passed locally as recorded in stage reports.
- Full Historical Archive & Compatibility QA and original player-save copy migration/load/save/reload remain not run in this overnight window; CI archive scope was skipped. No original player saves were available in the repository/profile.
- Draft v0.17.0 notes are under `docs/overnight/2026-12-11/release-drafts/`; this is not approved release metadata.

## Evidence locations

- Repository reports: `docs/overnight/2026-12-11/`.
- Large local QA output: `../../outputs/overnight/2026-12-11/` relative to this repository; raw captures stay outside Git.

## Next action

Wait for CI #236 to finish and evaluate its material job. Only then recheck remote HEAD and push the already-reviewed local source/report commits as a normal fast-forward. If #236 is still running at 09:30 CET, the no-push gate remains in force and the local commits must be reported as waiting. No new candidate is approved for ordinary-world rollout.
