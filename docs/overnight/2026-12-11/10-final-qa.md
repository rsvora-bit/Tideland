# 10 — Final QA

Status at 2026-12-12 09:12 CET: **REVIEW REQUIRED**. Source follow-up SHA `db00689eb93a3dcf1ac1a43d62ece2d57b0921ad`; clean report/build commit `51ea968687e3ae3a6721a564a2d7fdcc0b3e0ebb`; no CI run yet applies to the source follow-up.

## Required checks completed locally

| Check | Result | Scope / limit |
| --- | --- | --- |
| `npm ci` | PASS | Node 22 macOS install, zero audit findings at install; complete earlier in CP32 setup |
| `npm test` | PASS, 71 files / 663 tests | Most recent full suite on `db00689` |
| `npm run build` | PASS | Production build on `db00689`; existing >500 kB main-chunk advisory remains |
| `node scripts/verify-release-metadata.mjs` | PASS | Metadata remains v0.16.0 / EA-16.0 |
| `npm audit` | PASS, 0 vulnerabilities | No dependency/package change in the local follow-up |
| `npm audit --omit=dev` | PASS, 0 vulnerabilities | No dependency/package change in the local follow-up |
| `npm run verify:fern-02` | PASS | Provenance, hashes, map dimensions, GLTF buffers/channels and LODs |
| `npm run test:development-material-assets` | PASS | Prior CP32 source baseline; verifies 10 surface IDs and 18 KTX2 maps |
| `npm run test:assets:world` | PASS | Prior CP32 source baseline; 31 GLBs, proxies and LOD asset integrity |
| `npx vitest run tests/unit/world/developmentIsland.test.ts` | PASS, 6/6 | Layout v2 deterministic coordinates and dry forest height |
| `npm run test:development-vegetation` | PASS | Clean production build / headed Apple M5 Chrome; dry temperate Forest, Original/Candidate, LOD0–LOD3, save/settings isolation, reset/exit and no unexpected errors |
| `node --test scripts/verify-version-archive.test.mjs` | PASS, 1/1 | Archive identity fixture only, not full historical archive QA |
| `git diff --check` | PASS before report finalization | Rerun after all report edits and before commit |

## Current CI and non-passing gates

- CI #236 for pushed SHA `c3a80c1c0d857c794f2822a59561a31a5da21cbf`, [run 48948035969](https://github.com/rsvora-bit/Tideland/actions/runs/48948035969): Validate, Save (both jobs), World, Interface and Rendering passed; Development Island Material remained in progress at last status check. `archive-build-qa` is skipped by the development branch route and is not a pass.
- CP28 geometry/collision integration [run 48948035911](https://github.com/rsvora-bit/Tideland/actions/runs/48948035911): both checks passed.
- Full Historical Archive & Compatibility QA was not run. Original user saves were not available, so no migration/load/save/reload on an owner save copy was possible.
- Local Playwright on macOS reports `WrongDocumentError` on physical Pointer Lock in this automation host. The focused run still exercised real trusted F3/click transitions; physical lock acquisition is not counted as passed.
- No Windows RTX 5060 comparison was performed.

## Screenshot and result evidence

All large captures remain outside Git under `../../outputs/overnight/2026-12-11/` relative to the repository:

- `01-rock-parity/` — matched legacy/candidate geometry and seed/collider evidence.
- `02-ktx2-pilot/` — KTX2/WebP captures and transcode manifests.
- `03-rock-materials/material-qa/` and `04-terrain-materials/` — selected surface family A/B captures.
- `05-vegetation/material-qa/clean-51ea968/` — clean-build matched fern Original/Candidate pair, labeled contact sheet and manifest. Full focused LOD QA captures and manifests are in sibling `clean-db00689/`.
- `09-mac-performance/` — six M5 benchmark result screens, full JSON and labeled contact sheet.

## Next step

Recheck run 48948035969 to completion and evaluate the material job. If it is complete, fetch origin, confirm it still points at `c3a80c1`, and push the verified local code/report using a normal fast-forward only. The new exact-SHA CI must still pass before the branch can be called ready. Keep historical archive and owner-save validation as release gates.
