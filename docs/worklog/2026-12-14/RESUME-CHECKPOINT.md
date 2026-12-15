# Tideland v0.18.0 — CP01–CP03 live task list

Updated: 2026-12-15 (Europe/Prague)
Canonical branch: `dev/v0.18.0-living-world`
Baseline: `c8e425565a93ebf592d67c94067d7fced7e008b1`
Verified CP02 remote parent: `7f85e0efbb2693dc21d3995199cdaaae72cd2144` (CI #344, run `49428326294`, `completed` / `success`)
Overnight backup HEAD (preserved separately, not pushed): `44b0330` (worktree `/Users/romansvora/.codex/worktrees/v018/Tideland`, verified bundle `v018-overnight-full.bundle`)

## CP01 — CI/CD Overhaul

- [x] Verify canonical remote HEAD and create isolated worktree.
- [x] Three-tier CI routing (`Quick CI`, `Subsystem QA`, `Full Release QA`), shard de-duplication, cost-balanced shards, `scripts/qa-server.mjs` teardown.
- [x] CP01 commit `fd674d3aa5a6cd0305244594ce9ed2a983af16f9` pushed; required CI green.

## CP02 — Performance Foundation

- [x] CP02 base `11d71dc750876598991407fc6e6a780a85ded8d0` integrated on top of CP01.
- [x] Scoped wet-material upload wait fix `9e3893ff5a63828e15ffa4b18c957c1f860b7414` and available-resolution fix `7f85e0efbb2693dc21d3995199cdaaae72cd2144` pushed.
- [x] Exact-SHA CI #344 (`https://github.com/rsvora-bit/Tideland/actions/runs/49428326294`) completed **success** (all required jobs green: `changes`, `validate`, `build-qa`, `build-production`, `material-shared`, `rendering`, `world`, `vegetation`, all 6 `material-shards`, `ci-summary`; unrelated jobs skipped by routing).

## CP03 — Vegetation Overhaul (verified foundation integrated)

- [x] Audit vegetation batching, culling, determinism, and simulation/raycast separation.
- [x] Fix Float32 index precision in vegetation LOD preparation (`scripts/lib/gltf-accessor-values.{mjs,d.mts}`, `scripts/prepare-selected-vegetation-lods.mjs`) + unit tests (`914cee9`, from local `b6e6440`).
- [x] Add reversible 128 m spatial vegetation cell culling (`914cee9`, from `b6e6440`) and conservative frustum culling (`5849573`, from `2684395`), preserving IDs, colliders, harvest/fall and `GrassCoverage`.
- [x] Add deterministic per-instance authored world-tree LOD with preset/FOV thresholds, hysteresis, compaction and diagnostics (`dc1cebe`, from `2b92f84`).
- [x] Synchronize Development Island preview foliage wind deformation in visible and alpha-tested shadow depth passes + `windShadow` QA assertion (`d5544c6`, from `b71a42b`).
- [x] Clean CP03 foundation verified locally on Node `v22.24.0` / npm `10.9.9` at `d5544c6`:
  - Targeted regression tests: **42/42** (5 files, `400 ms`)
  - Full `npm test`: **760/760** (87/87 files, `52.64 s`)
  - `npx tsc --noEmit` and `node --check` on 4 modified `.mjs` scripts: **PASS**
  - Production build (`VITE_TIDELAND_QA=0`), `verify-ktx2-bundle.mjs`, `check-no-qa-bridge.mjs` (port `4178`): **PASS**
  - QA build (`VITE_TIDELAND_QA=1`), `verify-ktx2-bundle.mjs`, `verify-release-metadata.mjs`, `git diff --check`: **PASS**
- [ ] Pending owner visual approval & separate follow-up (NOT included in this push):
  - `tree_small_02` reduced geometry pilot (local `29dd72a`)
  - `shrub_01` reduced geometry pilot (local `48f0c4f`)
  - Ordinary-world alpha-canopy shadow parity review & distant foliage impostor pilot

## Kept separate in overnight backup (`44b0330`)

All Codex overnight commits and ignored QA artifacts remain intact in `/Users/romansvora/.codex/worktrees/v018/Tideland` (untouched) and backed up in `/Users/romansvora/Documents/Tideland -- Antigravity 012/backups/2026-12-15-v018-morning/v018-overnight-full.bundle` (508 MB, `git bundle verify` OK):

- **Already integrated remotely (skipped):** `2fe9d15` (duplicate of `9e3893f`), `cf6d61b` (duplicate of `7f85e0e`)
- **Unapproved CP03 asset pilots:** `29dd72a` (`tree_small_02`), `48f0c4f` (`shrub_01`)
- **CP04 (terrain tiling/parity/GPU timer evaluation):** `795bac1`, `72413b6`, `ff100e9`, `45cf451`, `d7b05fb`, `0f23392`, `159735e`, `376bfaa`, `23fd1de`, `2bc5a2d` + CP04 worklogs
- **CP05 (memory estimate fix & audit docs):** `47e3ba3` + CP05 worklogs
- **CP06 (rendering QA docs):** `9621a3e`
- **CP08 (Pointer Lock diagnostics & smoke docs):** `05311b0`, `88a7b5d`, `932b859`, `f7945e2`
- **Mixed status/roadmap docs:** kept out of this clean CP03 push to avoid stale cross-checkpoint claims.

## Next safe steps

1. Monitor the exact-SHA GitHub Actions run triggered by this CP03 foundation push.
2. Once green, review/integrate CP05 (`47e3ba3`), CP04 (optional terrain-tiling eval QA), and CP08 (`05311b0`) selectively as separate scoped commits.
3. Keep `tree_small_02` (`29dd72a`) and `shrub_01` (`48f0c4f`) separate until Roman grants explicit visual approval.
4. Do not modify `main`, immutable tags, releases, public version (`0.17.0`), or production assets.

### Current activity

Clean CP03 vegetation foundation (`914cee9`, `5849573`, `dc1cebe`, `d5544c6`) prepared on top of verified CP02 remote HEAD `7f85e0e`. All local regression tests, full unit suite (`760/760`), TypeScript, syntax, production/QA builds, KTX2 verification, production QA-bridge exclusion, and release metadata checks passed. Ready for fast-forward push to `dev/v0.18.0-living-world` and exact-SHA CI verification.

## Afternoon continuation — CP03–CP08 task status (15 Dec 2026)

Canonical branch remote baseline: `0145138c3a52316b6bdf07ed6c84ddd3499ee1b5`. Current implementation work is isolated in `/Users/romansvora/.codex/worktrees/v018/Tideland-cp03-candidate`; immutable QA build worktree is `/Users/romansvora/.codex/worktrees/v018/Tideland-ci345-qa`. The original overnight worktree and verified bundle remain preserved as listed above.

| Priority / checkpoint | Status | Current evidence and next gate |
|---|---|---|
| P0 CP01 CI/CD | CI validated | CI #342 success; no new work planned. |
| P0 CP02 Performance | CI validated | CI #344 success; no new work planned. |
| P1 CP03 Vegetation | Telemetry correction CI #346 passed; three-seed headed M5 vegetation/culling/harvest QA locally passed on exact `a61afb9` | Seeds 731942 / 314159 / 42 each passed on Chrome 159 / ANGLE Metal, zero browser/WebGL errors. Evidence and limits: `docs/worklog/2026-12-15/CP03-THREE-SEED-QA.md`. Geometry gallery still awaits Roman's visual approval; ordinary canopy shadows and distant impostors remain incomplete. |
| P2 CP04 Terrain | Integrated as `03670b4`; documentation whitespace correction `11cc19c` pushed; exact-SHA CI #348 running | #347 failed only before tests because two trailing spaces triggered `git diff --check`. Corrected. Terrain experiment passed 12/12 exact-candidate M5 route combinations; original renderer stays default. CI #348: https://github.com/rsvora-bit/Tideland/actions/runs/49555425102 |
| P3 CP05 Materials/KTX2 | Memory-estimate fix is remotely integrated within `a61afb9`; exact-SHA CI #349 is running | Focused tests 18/18; full suite on CP04+CP05 code 762/762 across 87 files; TypeScript/build, KTX2 bundle and production QA-bridge exclusion passed. 334 variants/55 materials/18 pilot KTX2 maps remain experimental; no production material promotion. |
| P4 CP06 Living World | Rendering QA evidence locally validated | R1–R5 headed M5 rendering QA passed on prior exact build; no new CP06 implementation in this continuation. |
| P5 CP07 World Diversity | Not started in this continuation | Keep generation identities unchanged; use reversible presentation-only candidates. |
| P6 CP08 Developer Tools | F1/F3/Shift+F3 smoke evidence; native Pointer Lock still requires manual verification | Procedure: `docs/worklog/2026-12-15/CP08-POINTER-LOCK-MANUAL.md`. Automation's `WrongDocumentError` is host-wide (also reproduced on a blank canvas); don't bypass user activation checks. |
| CP09 Release | Out of scope | Do not start. |

### Latest verified task results

- [x] Diagnose CI #345 failed assertion against actual Actions logs and exact SHA `0145138...`.
- [x] Reproduce Testing Mode telemetry in an immutable QA build; identify live tree counts as `TREES LOD6/57/399` while structured LOD data reported a different later-frame snapshot (`[4,45,549]`, total 598). The UI and QA bridge read live per-frame state at separate times, so exact cross-frame equality is not a valid invariant.
- [x] Update the strict Testing Mode World QA to verify a three-level nonzero count distribution, internal consistency of the structured tree counts, valid selected rock/shore LOD, and a known nearest asset ID plus integer distance. Browser QA passed **41 assertions** on Node 22.23.5 arm64 and headed Chrome `ANGLE (Apple, ANGLE Metal Renderer: Apple M5, Unspecified Version)`, with zero console/page errors.
- [x] Full unit suite: **760/760 tests, 87/87 files** on Node 22.23.5 arm64.
- [x] TypeScript/production build and KTX2 bundle verification pass; production QA-bridge exclusion smoke pass.
- [x] Explicit QA bundle manifest verifies all 789 files for exact game SHA `0145138...`; same exact-SHA bundle passed the complete Testing Mode World QA.
- [x] Commit only the targeted CP03 telemetry QA correction.
- [x] Push the scoped CP03 telemetry QA correction as `ff205a1b9c52cec1eff5537024592d8c9224a7c8` after checking the remote parent.
- [x] Exact-SHA CI #346 (`https://github.com/rsvora-bit/Tideland/actions/runs/49551415855`) passed.
- [x] Correct trailing whitespace that caused CP04 CI #347 classifier failure; the exact correction is pushed as `11cc19c74f4c7ba45f2e1bb622d23e8b8da24677`.
- [ ] Wait for exact-SHA CI #348 (`https://github.com/rsvora-bit/Tideland/actions/runs/49555425102`) before pushing CP05.

Current remote HEAD is `a61afb9d77ea222a9d31ebc65e3817c88b94edd4`. Exact-SHA CI #349 is running. Local CP03 three-seed QA was run against this exact SHA; screenshots/JSON are outside Git under `outputs/day-sprint/2026-12-15/cp03-three-seed-metal/`.
