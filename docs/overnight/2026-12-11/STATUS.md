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
| 00 baseline | PASS | `1747697` | Checkout, instructions and CI reviewed |
| 01 rock parity | PASS | `8aaa698` | Exact v0.16.0 parity passed on 3 seeds using headed Chrome / Apple M5 Metal; matched A/B screenshots and collision QA passed on `d7dd9b1` |
| 02 KTX2 pilot | PASS (owner review pending) | `4018764` | 18 provenance-checked KTX2 maps; all 6 sets transcode/upload on Apple M5 ASTC; browser fallback, disposal, save/settings isolation pass |
| 03 rock materials | PASS locally; push pending | `fae607a` | Five owner-selected rock IDs; 30 WebP variants; all 28 requested preset combinations plus matched actual-surface A/B passed on Chrome/Apple M5 |
| 04 terrain materials | PASS locally; commit/push pending | `15969ed` | Three owner-selected soil IDs; 18 WebP variants; 40 material/preset cases plus matched terrain-patch A/B passed on Chrome/Apple M5 |
| 05 vegetation | PLANNED | — | Owner-selected list only |
| 06 structures and props | PLANNED | — | Owner-selected list only |
| 07 ocean and rendering | PLANNED | — | R1–R5 pilots exist; R6 and acceptance pending |
| 08 world integration | PLANNED | — | No unapproved production promotion |
| 09 Mac performance | PLANNED | — | Matched local hardware study pending |
| 10 final QA | PLANNED | — | Final SHA gates pending |

## Evidence locations

- Repository reports: `docs/overnight/2026-12-11/`.
- Large local QA output: `../../outputs/overnight/2026-12-11/` relative to this repository; raw captures stay outside Git.

## Latest commits and CI

- CP28 geometry parity and collision workflow: [run 48875286416](https://github.com/rsvora-bit/Tideland/actions/runs/48875286416) — PASS.
- CP28 integration geometry and collision for exact SHA `5e1f022d5c1a8974f1eeea99ab25ffc8c47cc2d4`: [run 48875286416](https://github.com/rsvora-bit/Tideland/actions/runs/48875286416) — PASS.
- General CI for `5e1f022d5c1a8974f1eeea99ab25ffc8c47cc2d4`: [run 48875286446](https://github.com/rsvora-bit/Tideland/actions/runs/48875286446) — still in progress at last check.
- CP29 source commit `401876419fb15853c102a6bd16a4617ff2ad50fd` was superseded before its Tideland CI completed; [#48878786191](https://github.com/rsvora-bit/Tideland/actions/runs/48878786191) was cancelled by the newer branch push. Its [CP28 integration geometry and collision #48878786256](https://github.com/rsvora-bit/Tideland/actions/runs/48878786256) passed.
- CP30 rock-material source and browser QA pass locally; implementation and report are committed as `fae607a`. Push is pending a final fetch/remote verification.

## Next action

CP31 tests and browser evidence are complete; review, commit and push the soil family after verifying remote HEAD. Continue with the next exact selected family only after this logical package is closed. No new material is approved for ordinary-world rollout.
