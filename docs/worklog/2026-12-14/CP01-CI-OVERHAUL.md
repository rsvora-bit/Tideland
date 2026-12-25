# CP01 — CI/CD Overhaul (`v0.18.0 — Living World`)

- **Date:** 2026-12-14
- **Branch:** `dev/v0.18.0-living-world`
- **Starting HEAD:** `8ff1c15139508ea636ee5e7c74fb3b8ca17c5a2f`
- **Published baseline (`main` / `v0.17.0^{commit}`):** `f1f2e4ea0bfdaebe1b18a6ddc2b148a9d3f02afe` (immutable tag `v0.17.0` and all 30 tags untouched)
- **Release version (`package.json`):** kept at `0.17.0`
- **Game source / assets / saves:** untouched (`src/`, `public/`, `package.json`, `package-lock.json`, `tideland-pages.yml`, `tideland-release.yml`)

## 1. Summary of implemented changes

1. **Three-tier CI in `.github/workflows/tideland-ci.yml`** (19 unique jobs; 24 job runs on `full-release` including 6 `material-shards`):
   - **Tier 1 — Quick CI (`validate`):** script syntax checks (15 scripts), `npx tsc --noEmit`, archive verifier regression (`verify-version-archive.test.mjs`), read-only remote tag inventory upload, `verify-release-metadata.mjs`, explicit `npm audit` (all + runtime recorded to Step Summary and uploaded artifact), full `npm test`, `test:development-material-assets`, and `test:assets:world`.
   - **Tier 2 — Subsystem QA:** changed-path classification via `scripts/ci-routing.mjs` with cross-cutting dependency rules, conservative fallback for unknown paths, `docs-only` short-circuit (with JSON validity check), and explicit `workflow_dispatch` inputs (`tier`: `full-release` default | `subsystem` | `quick`; `subsystems`: comma-separated list).
   - **Tier 3 — Full Release QA:** mandatory before any release via `workflow_dispatch` with `tier=full-release` on `dev/v0.18.0-living-world`. Retains every functional assertion and gate, including `geometry-collision-qa`, `legacy-parity-qa` (GLB blob checks + `v0.16.0` parity), `project-release-qa`, `archive-build-qa` (full historical archive compatibility), `tech-tree-qa`, `material-shared`, all 6 `material-shards`, and `production-bridge-check`.
   - **Honest aggregate reporting (`scripts/ci-summary.mjs`):** distinguishes `success`, `failure`, `cancelled`, `skipped`, and `missing`; fails if any required job or `changes` fails/is cancelled/is missing; never treats skipped jobs as passes; labels `full-release` vs partial runs explicitly.
2. **Immutable SHA-verified build artifacts & caching:**
   - Removed global `VITE_TIDELAND_QA` from the workflow.
   - Separated `build-production` (`VITE_TIDELAND_QA=0`) and `build-qa` (`VITE_TIDELAND_QA=1`), each emitting and verifying a SHA-256 + byte-size + embedded-commit manifest via `scripts/dist-manifest.mjs`.
   - Added `production-bridge-check` (`scripts/check-no-qa-bridge.mjs`) asserting `typeof window.__TIDELAND === 'undefined'` and zero console/page errors on the ordinary production build.
   - `archive-build-qa` explicitly depends on `build-qa` and sets `VITE_TIDELAND_QA: '1'` **only** inside its isolated archive test harness step because `scripts/qa/archive/archive-browser-qa.mjs` calls `window.__TIDELAND.sim()` on the candidate root and archived `v0.17.0+` snapshots (`tideland-pages.yml` and `tideland-release.yml` remain unset).
   - Added `actions/cache@v4` for Playwright Chromium (`~/.cache/ms-playwright`, keyed on `package-lock.json`) and run-scoped artifact names (`${{ github.run_id }}-${{ github.run_attempt }}`).
   - Protected concurrency group `tideland-ci-${{ github.ref }}-release-lock` (`cancel-in-progress: false`) for `main` and `full-release` runs vs `tideland-ci-${{ github.ref }}-dev` (`cancel-in-progress: true`) for ordinary dev pushes.
   - Added `scripts/qa-server.mjs` for strict-port Vite preview / static HTTP serving with readiness checks, path-traversal protection, early-exit log tailing, and reliable process-tree teardown.
3. **Retired obsolete branch-specific CP28 workflows:**
   - Deleted `.github/workflows/cp28-integration-qa.yml` and `.github/workflows/cp28-legacy-parity-qa.yml` while retaining all assertions inside `geometry-collision-qa` and `legacy-parity-qa` in `tideland-ci.yml`.
4. **Deduplicated Material QA (`material-shared` + 6 LPT cost-balanced shards):**
   - Extracted `scripts/qa/rendering/material-qa-shards.mjs` as the single source of truth for all **61** material profiles, quality presets, extra-channel IDs, wet-capture IDs, matched-view specs (including `equipment` fixture capture), cost heuristic, and deterministic LPT partitioning.
   - Updated `scripts/qa/rendering/development-island-qa.mjs` with `--scope=material-shared` (rejects shard/manual IDs) so focused shards (`--scope=material --shard=i/6`) execute lean boot + assigned profiles × 4 presets + matched Ultra A/B captures + assigned wet captures + save/storage/exit isolation without repeating F1/compact-F3/pointer-lock/static-props/LOD3/`SurfaceImperfections001`/KTX2/real-rock-low-ultra/material-controls/rapid-switch/stale-reset/failed-load/61-material gallery/heavy-reset checks.
   - Added `tests/unit/world/material-qa-coverage.test.ts` validating all 61 runtime `DEVELOPMENT_MATERIAL_VARIANTS`, 64 asset manifest dirs, dimensions, extra channels, 244 preset combinations, 61 matched capture specs, and `development-island-qa.mjs` wiring.
5. **Tech Tree QA reliability overhaul (`scripts/qa/tech-tree/tech-tree-qa.mjs`):**
   - Eliminated 5 redundant full boots (`12 → 7` total boots: 1 initial + 6 genuine single `page.reload()` calls via `reloadToContinue()`).
   - Replaced bare `'browser state timeout'` errors with phase-labeled structured diagnostics (`timeout-<phase>.png`, loading percent/status/detail, error/requestFailure/crash counts, visibility/focus).
   - Added `[TECH-TREE BOOT]` polling telemetry, `requestfailed` and `crash` listeners, `executionKind` (`software`/`hardware`/`unknown`), `deviceInfo`, `build`, `reloadCount`, and `phaseTimings` in `results.json`.
   - Fixed non-macOS `executablePath` fallback.
   - Preserved all **49** exact assertions (`47` static labels + `1` loop × `2`), genuine save/reload, and crafting timings (`TIDELAND_QA_CRAFT_TIMEOUT_MS=600000` in CI).
   - Aligned `bootTimeoutMs` from `120000` to `360000` (matching `development-island-qa`, `testing-mode-qa`, `interface20-qa`, and `archive-browser-qa`) and CI job timeout from `60` to `75` min based on local SwiftShader forensic evidence below.
6. **Documentation & governance:**
   - Added **Gemini Pro** (independent read-only research & audit agent) and updated three-tier CI / retired CP28 notes in `AGENTS.md` and `docs/WORKFLOW-RULES.md`.
   - Created `docs/V0.18.0-LIVING-WORLD-PLAN.md` (CP00–CP09 roadmap).
   - Preserved reference notes from deleted `qa-check/cp28-seed-314159` externally; did not apply its obsolete workflow/patch blindly.

## 2. CI architecture: CI #334 baseline vs CP01

### CI #334 baseline (`5a7d9cd`, run `49281440197`, wall time `201.27 min`, total `724.62` runner-min)

| Job | Conclusion | Duration |
| --- | --- | ---: |
| `changes` | success | 0.23 min |
| `validate` | success | 2.83 min |
| `development-island-qa (material-1)` | success | 99.98 min |
| `development-island-qa (material-2)` | success | 67.83 min |
| `development-island-qa (material-3)` | success | 94.47 min |
| `development-island-qa (material-4)` | success | 67.37 min |
| `development-island-qa (material-5)` | success | 77.48 min |
| `development-island-qa (material-6)` | success | 62.02 min |
| `development-island-qa (rendering)` | success | 23.17 min |
| `development-island-qa (vegetation)` | success | 39.22 min |
| `development-island-qa (world)` | success | 30.80 min |
| `browser-save-qa (save, 30)` | success | 12.45 min |
| `browser-save-qa (world, 60)` | success | 7.68 min |
| `interface-browser-qa` | success | 9.22 min |
| `project-release-qa` | success | 1.48 min |
| `archive-build-qa` | success | 64.63 min |
| `release-runtime-smoke` (incl. Tech Tree) | failure | 63.75 min |
| **Total runner minutes (material sum = `469.15 min`)** | **16 pass / 1 fail** | **724.62 min** |

### CP01 structural changes

- Ordinary **docs-only** pushes skip builds and browser QA (`changes` only).
- **Quick CI** executes unit tests, types, metadata, audit, and asset checks; `build-production` and `build-qa` run once per run and fan out immutable SHA-verified artifacts.
- **Material QA** separates repeated common checks into one `material-shared` job instead of executing them 6 times across `material-1`..`material-6`.
- Actual cloud CI speedup is **not claimed** until measured against a completed equivalent `full-release` run on GitHub Actions.

## 3. Material profile audit (`59 vs 61` and `51 vs 61`)

- `DEVELOPMENT_MATERIAL_VARIANTS` defines **61** profiles (`rock: 7`, `terrain: 24`, `bark: 6`, `structure: 19`, `equipment: 5`).
- `public/assets/development-island/materials/` contains **64** directories (`61` profiles + `foam-001`, `foam-003`, `surface-imperfections-001`).
- Prior `scripts/qa/rendering/development-island-qa.mjs` listed **59** profiles (omitted Poly Haven `rough-linen` `511×512`/`1022×1024` and `fabric-leather-01` `512×512`/`1024×1024`) and only **51** matched Ultra A/B captures (omitted those 2 plus 8 ambientCG override profiles: `ground-025`, `ground-061`, `ice-002`, `bark-004`, `fabric-001`, `rope-003`, `plastic-018b`, `metal-037`).
- Prior `scripts/material-qa-shards.test.mjs` hardcoded `length: 59`.
- Audit across all 61 TypeScript profiles and 14 JSON manifests found **0 mismatches**.

### Cost-balanced 6-shard LPT assignment (min `109`, max `118`, spread `9` / `8.3%`)

Cost heuristic: base `10` (4 presets + matched Ultra A/B), `+10` for `2048 px` tier, `+2` for 4th PBR channel (`ao`/`metalness`), `+4` for wet clear/storm pair, `+1` for `terrain`/`rock` shader/patch overhead. Heavy profiles: `rock-01:25`, `ground-085:25`, `ground-056:15`, `ground-025:13`, `ground-061:13`, `bark-004:12`, `metal-037:12`.

| Shard | Count | Cost | Profiles |
| --- | ---: | ---: | --- |
| `1/6` | 9 | 109 | `rock-01`, `rock-ground`, `gravel-ground-01`, `withered-grass`, `snow-field-aerial`, `tree-bark-03`, `worn-planks`, `corrugated-iron`, `metal-plate-03` |
| `2/6` | 9 | 109 | `ground-085`, `aerial-rocks-02`, `dirt-aerial-03`, `grass-path-2`, `wood-planks`, `concrete`, `rusty-metal-sheet`, `rough-linen`, `ice-002` |
| `3/6` | 10 | 109 | `ground-056`, `bark-014`, `rock-face`, `soil-dirt`, `sand-01`, `aerial-grass-rock`, `raw-wooden-floor-01`, `concrete-floor`, `rusty-corrugated-iron`, `fabric-leather-01` |
| `4/6` | 11 | 118 | `grass-001`, `mossy-rock`, `mud-forest`, `coast-sand-01`, `forrest-ground-01`, `pine-bark`, `wooden-rough-planks`, `damaged-concrete-floor`, `blue-metal-plate`, `ground-025`, `fabric-001` |
| `5/6` | 11 | 118 | `rock-boulder-dry`, `seaside-rock`, `forest-floor`, `aerial-beach-01`, `snow-02`, `knotted-pine-bark`, `rough-wood`, `brick-wall-09`, `rust-coarse-01`, `ground-061`, `rope-003` |
| `6/6` | 11 | 118 | `rock-boulder-cracked`, `rock-path`, `sparse-grass`, `snow-03`, `jolcham-oak-bark-01`, `medieval-wood`, `stone-brick-wall-001`, `green-metal-rust`, `bark-004`, `plastic-018b`, `metal-037` |

## 4. Tech Tree QA forensic findings (SwiftShader software rendering)

- Root cause of redundant load cost: 5 of 6 reloads ran `page.reload()` followed by `boot()` (which called `page.goto()`), resulting in **12 full boots instead of 7**.
- Local functional run on `ANGLE Google Vulkan 1.3.0 SwiftShader Device` (`executionKind: "software"`, `results.json` at `test-results/cp01-tech-tree/results.json`) with single-reload fix reached **32/49 assertions** before hitting the old `120000 ms` `bridge-init` timeout (`1355.1 s` total, `0` console errors, `0` request failures, `0` crashes):
  - `initial-boot`: `66.6 s`
  - `new-game-and-early-shirt`: `96.8 s`
  - `tier1-workbench-research`: `30.3 s`
  - `reload-after-workbench2`: `130.3 s`
  - `tier2-field-medicine`: `187.0 s`
  - `reload-after-field-medicine`: `134.6 s`
  - `tier2-dockside-cleaver`: `104.4 s`
  - `reload-after-dockside-cleaver`: `148.3 s`
  - `tier3-quarry-plate`: `328.0 s`
  - `reload-after-quarry-plate`: timed out at `120.1 s` (`bridge-init`) at `80%` (`Placing landmarks`); `8% → 36%` progressed noticeably slower than earlier reloads — flagged as a **CP02 teardown/memory investigation candidate**.
- Aligning `bootTimeoutMs` to `360000` matches the four other browser QA scripts without weakening assertions or accelerating simulation.

## 5. Bugs caught and fixed during CP01 local validation

1. **`scripts/qa-server.mjs`:** mapped `npm` to `npm.cmd` (`shell: true`) on `win32` after `spawn npm ENOENT`.
2. **`scripts/ci-routing.mjs`:**
   - added `scripts/dist-manifest.mjs` to `isCoreOrBuildPath` so it no longer triggers unknown fallback;
   - changed `subsystems.website = ...` to `if (...) subsystems.website = true;` so subsequent core files cannot overwrite `website` back to `false` (added order-independence regression test in `tests/unit/ci/ci-routing.test.ts`).
3. **`scripts/ci-summary.mjs` & `tideland-ci.yml`:** added `EXP_CHANGES` / `RES_CHANGES` check so a failed `changes` job cannot be masked by `ci-summary`, and updated the passing label to distinguish `full-release` from partial runs.
4. **`archive-build-qa` dependency:** updated from `build-production` to `build-qa` with isolated `VITE_TIDELAND_QA: '1'` inside the CI archive build step after confirming `scripts/qa/archive/archive-browser-qa.mjs` requires `window.__TIDELAND`.
5. **`scripts/qa/rendering/development-island-qa.mjs` (`SurfaceImperfections001`):** local RTX 5060 run (`task-295`) caught a timeout waiting for `overlay.albedo/normal/mask.uploaded` right after `metal-037` left the camera at `actualViews.construction`. Added explicit `actualViews.ground` camera positioning (`timeOfDay=10`, `clear`) and timeout diagnostics before toggling the detail overlay; verified standalone in `--scope=material-shared`.

## 6. Local validation results

- **Syntax (`node --check`):** all 15 scripts in CI workflow PASS.
- **YAML sanity (`.github/workflows/tideland-ci.yml`):** 213/213 `${{ }}` balanced, 0 tabs, all `needs:` references valid.
- **Unit tests:** full `npm test` passed **83/83 files, 730/730 tests** (`142.57 s`, baseline was 80/709); after adding the `website` order-independence test, `tests/unit/ci/ci-routing.test.ts` passed **14/14** (`1.95 s`, total suite now 731 tests), `tests/unit/ci/qa-server.test.ts` **3/3**, and `tests/unit/world/material-qa-coverage.test.ts` **PASS**.
- **Metadata & asset checks:** `verify-version-archive.test.mjs` (`1/1`), `verify-release-metadata.mjs` (`0.17.0 EA-17.0 2026-12-13`), `test:development-material-assets` (`334` surface variants across `55` materials + `18` KTX2 variants), `test:assets:world` (`31` GLBs + `31` collision proxies).
- **Production vs QA build separation:**
  - `VITE_TIDELAND_QA=0`: PASS (`4.55 s`, `index-B59WDtQa.js` `3,808.28 kB`, 789 manifest files verified); `check-no-qa-bridge.mjs` via `qa-server.mjs` (SwiftShader) PASS.
  - `VITE_TIDELAND_QA=1`: PASS (`4.66 s`, `index-3-DkHnI3.js` `3,833.46 kB`, `+25.18 kB`, 789 manifest files verified).
- **Routing simulation:** verified `docs-only`, `material`, `unknown`, `full-release`, `quick`, `subsystem`, and CP01's own 18 changed paths (`tier=subsystem`, `unknown_count=0`, 11 selected, 3 skipped: `geometry`, `parity`, `archive`).
- **Real hardware GPU QA (NVIDIA GeForce RTX 5060, `D3D11`):**
  - 10 previously missing matched-capture profiles (`rough-linen` at exact `511×512` / `1022×1024`, `fabric-leather-01` at `512×512` / `1024×1024`, `ground-025`, `ground-061`, `ice-002`, `bark-004`, `fabric-001`, `rope-003`, `plastic-018b`, `metal-037`): **all 4 presets + matched Ultra A/B captures incl. `equipment` fixture PASS** in `176.8 s`.
  - Standalone `--scope=material-shared` (after `actualViews.ground` fix): **PASS** in `105.9 s` (`SurfaceImperfections001` `11.3 s` incl. KTX2/18/19/20, real GPU-compressed KTX2 at 512/1024/2048 + 404 WebP fallback, rapid switch `49/49` disposed, stale reset `52/52` disposed, failed texture fallback `52/52` disposed, full **61-material gallery** `239/239` disposed / `liveTextures: 0` / `< 350 MiB` / all 61 inside NDC, reset/exit isolation, 0 console/page errors).

## 7. Remaining risks and follow-ups

- **Tech Tree progressive reload slowdown:** `reload-after-quarry-plate` took noticeably longer during `8% → 36%` generation on SwiftShader; investigate potential teardown/GC/memory retention across repeated same-tab reloads during CP02.
- **Software-rendered CI ≠ hardware benchmark:** GitHub Actions SwiftShader timings are functional validation only; matched hardware comparisons require identical device, seed, settings, and viewpoint.
- **Full Release QA still mandatory:** CP01's push routes to `tier=subsystem` (`geometry`, `parity`, `archive` skipped). Before any `v0.18.0` release, run `workflow_dispatch` with `tier=full-release` on `dev/v0.18.0-living-world`.
- **No `git` commit speedup claim yet:** compare actual GitHub Actions run durations after push against CI #334 baseline (`724.62` runner-min / `201.27` wall min).
- **Local `tests` note:** `tests/unit/ci/ci-routing.test.ts` passed after the final `website` fix; full 83-file `npm test` ran prior to that 1-line fix and 1 added test (GitHub Actions `validate` runs the full suite on the pushed commit).

## 8. macOS CP01 hardening handoff (2026-12-14)

This section records the later verified Mac work against the exact CP01 base `c8e425565a93ebf592d67c94067d7fced7e008b1`; it supersedes earlier pending/partial test counts above for the files changed in this handoff. No CP02 patch has been applied in the CP01 commit.

- **CI #340 live review:** run `49343065638` completed with conclusion `cancelled`; the honest summary failed because required `Development Island (world)` was cancelled at 45.10 min (QA step 44.08 min). The other selected jobs passed. Measured job/step durations: Tech Tree 72.08/70.80 min; longest material shard 6/6 83.48/82.12 min (5/6 83.40/82.20); shared material 37.07/35.30; rendering 29.17/28.38; vegetation 27.07/26.08.
- **Timeout hardening:** island world 65/58, Tech Tree 90/82, material shards 110/100, shared material 60/52, rendering 55/48, vegetation 55/48 minutes (job/QA-step). Retained separate guarded limits for geometry, legacy parity and archive browser QA. These are execution ceilings with headroom above observed durations; they do not relax QA assertions.
- **Routing review:** asset-selection registry changes now enable all material shards as well as shared, vegetation and island-world QA. Added regression coverage for registry routing, metadata/docs classification, core and unknown paths, publication workflows, and ordering interactions.
- **Teardown defect reproduced on macOS:** a process-group leader exited on `SIGTERM` while a descendant ignored it; the previous helper returned in 2 ms and left the descendant alive. `gracefulStopProcessTree()` now waits for the POSIX process group to disappear and escalates the group to `SIGKILL` after its grace period. Added regression tests for ignored-signal descendants plus QA-server cleanup after child failure and cancellation.
- **Environment:** Apple Silicon reported `arm64`; isolated official Node `v22.16.0` / npm `10.9.2` used from `/tmp/node22`, no administrator access. `npm ci`: success, 0 audit findings.
- **Local tests:** focused routing/server tests **23/23**; full `npm test` **83/83 files, 737/737 tests**; `npx tsc --noEmit`; `node --check` on the two modified `.mjs` files; Ruby YAML parse; `git diff --check`; both `npm audit` and `npm audit --omit=dev`: **0 vulnerabilities**.
- **Builds:** production and QA Vite builds succeeded. Both emit the existing >500 kB chunk advisory. The production `check-no-qa-bridge.mjs` passed in visible installed Chrome with zero console/page errors after correcting the preview URL to the selected port.
- **Handoff integrity:** ZIP CRC validation and every entry in `SHA256SUMS.txt` passed. The archive's computed SHA-256 is `f7e46d09344002f1c718879ddbbc310898623e8fb9340b56c16ecf2bb3dad8da`, while its included README describes a different original container hash (`a956ebfe…`); treat that as a repackaged container, not as the listed payload hashes. CP02 remains available under `CP02/` in the preserved source ZIP.
- **Status at this worklog update:** CP01 changes are locally validated but not yet committed or pushed; CP01 acceptance awaits successful exact-SHA required GitHub Actions. See [`RESUME-CHECKPOINT.md`](RESUME-CHECKPOINT.md) for the live CP01–CP03 task list and continuation gates.
