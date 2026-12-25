# CP03 CI #345 — F3 World LOD telemetry

Date: 15 Dec 2026 (Europe/Prague)

## Baseline and failure

- Branch: `dev/v0.18.0-living-world`
- Exact remote baseline: `0145138c3a52316b6bdf07ed6c84ddd3499ee1b5`
- Failed run: [CI #345](https://github.com/rsvora-bit/Tideland/actions/runs/49468501374)
- Failed job: World QA (Testing Mode), job `152284442643`
- Failure location: `scripts/qa/world/testing-mode-qa.mjs:59`
- GitHub Actions log: `AssertionError: F3 world telemetry identifies active tree, rock, shoreline LOD and nearest asset ID`; browser errors were empty.

The old check required `/TREES LOD[012]/`, which only describes CP02's single quality-selected LOD index. CP03 reports the number of visible instances at each of its three per-tree LOD levels. The exact build displayed, for example, `TREES LOD6/57/399`; the first count is not an LOD index. The test rejected this valid output before checking its other three conditions.

The QA bridge exposes the structured tree distribution separately. One exact run read UI counts `6/57/399`, followed by structured data `[4,45,549]` (598 total). Those are live values read on different animation frames while the world continues simulating, so equality between the rendered string and a later bridge snapshot is not a valid invariant. The structured snapshot was internally consistent (`4 + 45 + 549 = 598`). Rock LOD was `0`, shoreline LOD was `0`, and nearest asset was `conifer_a (10m)`, a registered world asset ID.

Conclusion: the CI failure was an outdated QA assertion following the intended per-instance CP03 LOD telemetry change. No game rendering or LOD data defect was reproduced. The asynchronous live snapshot behavior is documented in the test comment; no timeout was increased.

## Change

Updated the World QA to keep separate meaningful assertions for:

- Three nonnegative tree LOD instance counts in the displayed telemetry, with at least one active count.
- A structured three-level LOD distribution whose entries are nonnegative integers and sum to the structured visible tree count.
- The selected rock LOD, matched to structured rock LOD data, with nonzero instances and batches.
- The selected shoreline LOD, matched to structured shore LOD data, with nonzero instances and an asset ID.
- The nearest asset line, requiring an ID found in the structured tree/rock/cliff asset lists and an integer distance.

The exact LOD counts in the DOM are not compared to a later bridge read because the simulation and render loop continue between tasks. No assertion was removed, no valid identifier scope was broadened, and no timeout was changed.

## Validation on Apple M5

- Clean immutable QA build from source SHA `0145138c3a52316b6bdf07ed6c84ddd3499ee1b5`, `VITE_TIDELAND_QA=1`, Node `v22.23.5`, arm64. QA dist manifest: 789 files; write and verification passed.
- Headed Chrome 159 WebGL renderer: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5, Unspecified Version)`, 1280×720, DPR 1. This is hardware accelerated; not SwiftShader.
- Complete `scripts/qa/world/testing-mode-qa.mjs --scope=world`: **41 assertions passed**, including telemetry, actual F3 interactions, overlay activation/deactivation, three asset teleports, hazard/weather flow, test save lock, and byte-for-byte unchanged browser saves. Zero unexpected console/page errors.
- `npm test` on Node `v22.23.5`: **760/760 tests, 87/87 files passed**.
- Node 22 production build (`tsc --noEmit && vite build`): pass; existing bundle-size advisory remains.
- `scripts/verify-ktx2-bundle.mjs`: pass.
- `scripts/check-no-qa-bridge.mjs` against production preview: pass; no QA bridge and no console/page errors.
- `git diff --check`: pending final pre-commit verification.

An initial local attempt used a production build for the QA runner and correctly timed out waiting for `window.__TIDELAND`; it was a harness setup error (missing `VITE_TIDELAND_QA=1`), not a product/test result. The subsequent clean QA build was configured identically to CI and all world checks passed.

## Commit and CI gate

The correction is committed locally as `test(cp03): validate per-instance LOD telemetry`. No new Actions run exists yet. The canonical remote was at the baseline SHA above before the local commit; immediately before push, verify the remote has not moved. Push only this test and worklog correction as a fast-forward. Then monitor the resulting exact-SHA CI before integrating any further checkpoint changes.

## Limitations and next work

- The Mac host's Playwright Pointer Lock `WrongDocumentError` from earlier isolated-host testing remains a separate manual verification item; no Pointer Lock check was bypassed in this telemetry QA.
- CP03 visual asset candidates still need Roman's review. Canopy shadow and distant impostor work remains incomplete/experimental.
- Continue CP03 only after the new exact-SHA CI result is known; then proceed to CP04–CP08 in the user's priority order, retaining the original world and save compatibility gates.
