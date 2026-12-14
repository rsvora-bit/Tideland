# Tideland v0.18.0 — CP01–CP03 live task list

Updated: 2026-12-14 (Europe/Prague)
Canonical branch: `dev/v0.18.0-living-world`
Baseline: `c8e425565a93ebf592d67c94067d7fced7e008b1`

## CP01 — CI/CD Overhaul

- [x] Verify canonical remote HEAD and create isolated macOS worktree.
- [x] Read `AGENTS.md`, workflow rules, release checklist and v0.18 plan.
- [x] Inspect the supplied archive; keep the archive unchanged and CP02 patch untouched.
- [x] Apply and review only the CP01 patch and proposed CI timeout reserves.
- [x] Prepare native ARM64 Node 22.16.0/npm 10.9.2; `npm ci` succeeded.
- [x] Run focused CI-routing and QA-server tests (23/23 passed).
- [x] Reproduce and correct orphaned descendant process after group leader exits.
- [x] Complete full unit tests, type/build/workflow checks, production QA-bridge check and dependency audits.
- [x] Update CP01 worklog; review routing and teardown regressions.
- [ ] Final diff check and commit CP01.
- [ ] Verify remote HEAD, push CP01 and monitor exact-SHA required CI to completion.

## CP02 — Performance Foundation

- [ ] Import only the documented complete/macOS-ready CP02 patch after CP01 commit.
- [ ] Review texture/material ownership, InstancedMesh disposal, shadow depth guard and GPU timer lifecycle.
- [ ] Run focused unit tests, complete unit suite, TypeScript, production/QA builds and bridge exclusion.
- [ ] Run ten-cycle headed Apple M5/Metal lifecycle QA, including context loss/restore and protected-save byte isolation.
- [ ] Record renderer, timer support/fallback, RAF, draw calls, triangles and resource-count evidence.
- [ ] Commit and push CP02 only after CP01 required CI is green; verify its exact-SHA CI.

## CP03 — Vegetation Overhaul

- [ ] Audit current vegetation rendering, world determinism, simulation/raycast dependencies and resource ownership.
- [ ] Fix and test Float32 index precision in asset preparation scripts.
- [ ] Establish matched Apple M5 baseline for fixed seeds/settings/cameras.
- [ ] Prototype reversible spatial vegetation batches; compare 64/128/256 m, preserving IDs/colliders/GrassCoverage.
- [ ] Add distance LOD/hysteresis and diagnostics without changing simulation or saves.
- [ ] Review approved development vegetation assets and process optimization candidates with provenance.
- [ ] Evaluate foliage shadows, alpha coverage, wind and distant impostors as bounded reversible pilots.
- [ ] Run staged deterministic/collision/harvest/AI/save/lifecycle QA and document any incomplete work.

## Final handoff

- [ ] Update roadmap, CP01–CP03 worklogs and this resume checklist.
- [ ] Report exact commits, CI links/results, local tests, M5 evidence, blockers and Antigravity's next CP03 step.
- [ ] Stop before CP04; do not change `main`, tags, releases, public version or production assets.

### Current activity

Focused CP01 tests passed (23/23); full `npm test` passed (83/83 files, 737/737). TypeScript, both builds, YAML/JavaScript syntax, production bridge exclusion, audits and diff checks passed. CP01 is locally ready for a final diff review and commit; it is not accepted until its required exact-SHA CI checks complete successfully. CP02 and CP03 have not been applied or implemented.
