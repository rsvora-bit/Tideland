# Checkpoint 21 — MacBook handoff

Status captured 2026-12-05. Work remains on `dev/v0.16.0-interface`; checkpoint 20 starts at `453083b9a07502948a93216970d3a05288f0ae11`. This handoff is a working QA/security/repository note, not a release record. No change was made to `main`, Pages, tags, Releases, save data or save schema.

## Checkpoint 21 — MacBook execution update

The MacBook checkout was verified on `dev/v0.16.0-interface` at the expected starting commit `6c214c8416ccaedfd134825eea33682ed4b9f760`. The host is Apple Silicon (`arm64`) on macOS 27.2.1, using Node.js 22.23.5 and npm 10.9.9. Dependencies were installed with `npm ci`; Playwright Chromium for macOS ARM64 was installed. No player save files were read, changed or migrated.

### Tech Tree craft-wait fix

`scripts/qa/tech-tree/tech-tree-qa.mjs` now uses `waitForCraftResult` for every craft-result wait, including Field Shirt, both Field Medicine pieces, Dockside Cleaver, Quarry Plate, Trauma Kit and Quarry Maul. It waits for the exact expected inventory count with a bounded 120-second timeout. On timeout it reports the target item, expected and actual counts, elapsed and allowed time, screen and each queued recipe with remaining and total game seconds. The original research, resource-cost, item-count, equipment, combat, death and save/reload assertions remain intact. Crafting times, game balance, save data and schema were not changed.

### MacBook validation results

- `npm test` passed after the QA change: 616/616 tests in 64/64 files (52.31 seconds), run separately from browser QA.
- `npm run test:tech-tree` passed all 49 assertions with zero application console errors. This included every craft, research gate, exact Scrap check, equipment behavior, death behavior and genuine save/reload check. The run used Playwright Chromium with SwiftShader; screenshots and `results.json` are in ignored `test-results/tech-tree/`.
- `npm run build` passed. Vite retained the existing warning that the main JavaScript chunk exceeds 500 kB.
- `node scripts/verify-release-metadata.mjs` passed: `0.15.0`, `EA-15.0`, dated `2026-12-05`.
- `npm audit` and `npm audit --omit=dev` both reported 0 vulnerabilities.
- The technical lead independently verified CI #182: all five jobs succeeded, all 616 unit tests passed, all 15 historical versions passed, and both v0.14.1 test-save migrations passed.

Checkpoint 21 is locally ready for review and its CI gate is green. This is not a public release; release metadata remains at v0.15.0. No production Pages deployment or release action was run.

## Changes prepared for transfer

- `package-lock.json`: safe patch updates within existing package ranges. `vite` 7.3.6 → 7.3.8, `vitest` and its `@vitest/*` packages 4.1.11 → 4.1.12, `tinyrainbow` 3.2.0 → 3.2.1. `package.json` ranges are unchanged.
- `.github/workflows/tideland-ci.yml`: `archive-build-qa` now runs on pushes and manual dispatches to both `dev/v0.15.0-foundation` and `dev/v0.16.0-interface`. Archive builder and required archive checks were not changed.

## Tech Tree QA findings

The legacy `test:tech-tree` waits only 10 seconds of wall time for the 2-second field-shirt recipe. In headless WebGL, the game simulation can run much slower than wall time: an instrumented copy observed `field_shirt` queued with 1.9 seconds remaining after four wall-clock seconds. Increasing that scratch copy's first recipe wait to 120 seconds (without changing the item assertion) allowed it to verify the complete field-shirt craft and later the `Tech knowledge survives save/reload` check. The unmodified repo test still has the short timeout.

The instrumented full scenario then timed out on a later 10-second `waitForFunction` while crafting Field Medicine gear. Other craft-result checks also have 15- or 20-second wall-clock limits. Next, convert these waits to explicit craft-result waits with useful queue/time diagnostics and a realistic bounded timeout; keep the exact item-count, cost and persistence assertions. Rerun the whole script in isolation.

## Dependency audit

Before patching, `npm audit` reported three affected dependency groups: high `vite@7.3.6`, moderate `vitest@4.1.11`, and its moderate transitive `@vitest/mocker@4.1.11`. The Vite advisories include `launch-editor` command/path handling and Vite dev-server path/middleware issues; the Vitest mocker advisories concern manual-mock code injection and Windows backslash traversal. These are development dependencies; the pre-update production-only audit was not captured, so do not claim a measured pre-update runtime-only count.

Relevant advisories: [GHSA-587h-7wmj-h5pm](https://github.com/advisories/GHSA-587h-7wmj-h5pm), [GHSA-qxg6-89mg-rqv8](https://github.com/advisories/GHSA-qxg6-89mg-rqv8), [GHSA-xp26-3454-mjgp](https://github.com/advisories/GHSA-xp26-3454-mjgp), [GHSA-rq7h-c2jc-7f22](https://github.com/advisories/GHSA-rq7h-c2jc-7f22). After compatible patch updates, full and `--omit=dev` npm audits both report zero vulnerabilities.

## Repository inventory

Remote refs at handoff: branches `main` and `dev/v0.16.0-interface`; 15 semantic version tags (`v0.7.7` through published `v0.15.0`, including intermediate patch versions); 13 `archive/branch/*` snapshot tags. Thus the archived release set contains 14 historical versions before v0.15.0. All 13 branch-snapshot tags were kept. Their tips are outside both `main` and the current development branch; each snapshot preserves 1–10 commits not reachable from either branch or any of the other snapshot tags. Do not remove these snapshots during cleanup. No deletion recommendation is safe without first exporting and reviewing those unique histories.

The archive CI job was skipped on Checkpoint 20 because it only selected the former Foundation branch. The filter change above should make the next push run the full historical gate, including all 14 older version archives and existing save/browser checks. A skipped gate is not archive compatibility evidence.

## Validation and next steps

- `npm ci`: passed after the lockfile update; npm reported zero vulnerabilities. The Windows host's npm configuration warned that the esbuild postinstall was blocked; `npm run build` nevertheless passed.
- `npm run build` and `node scripts/verify-release-metadata.mjs`: passed; metadata remains v0.15.0 / EA-15.0. Build retains the existing large JavaScript chunk warning.
- `npm audit` and `npm audit --omit=dev`: both zero after the update.
- `npm test` was run concurrently with WebGL browser QA and reported 601/616 passing; 15 route-seed tests hit their existing 5-second limits. Treat this run as inconclusive and rerun the suite without browser load.
- No full Tech Tree QA pass yet. See the bounded-wait fix above.
- No Vercel/Pages action and no performance benchmark.

On the MacBook: check out this branch, install the project Node version (CI uses Node 22), run `npm ci`, then run unit tests, build, release-metadata verification, Tech Tree QA and the full archive/browser workflow. Install Chromium/Chrome for Playwright. Keep the 0.15.0 release metadata and existing saves/tags intact.
