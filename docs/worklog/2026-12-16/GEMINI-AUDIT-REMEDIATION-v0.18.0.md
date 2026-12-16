# Gemini Audit Remediation Report — Tideland v0.18.0 (`Living World`)

- **Date:** `2026-12-16`
- **Branch:** `dev/v0.18.0-living-world`
- **Preserved Audited Baseline:** `fc62de551e1f8808ba2f7e115eaf66903d078a22` (local branch `audited-fc62de55`)
- **Immutable Refs Preserved:** `main` (`f1f2e4ea0bfdaebe1b18a6ddc2b148a9d3f02afe`), historical tags `v0.7.7`–`v0.17.0`, `package.json` version (`0.17.0`)
- **Audit Reference:** Gemini independent audit (`NOT READY` verdict on `fc62de55`, items `RB-1`–`RB-3` and `EX-1`–`EX-6`)

---

## Summary Disposition

| ID | Severity | Status | Primary Files Changed | Verification Evidence |
| --- | --- | --- | --- | --- |
| `RB-1` | P0 | **RESOLVED** | `src/rendering/vegetationSpatial.ts`, `src/rendering/environment.ts`, `tests/rb1-vegetation-correctness.test.ts`, `scripts/tree-culling-qa.mjs` | Unit tests (`rb1-vegetation-correctness.test.ts`, `vegetation-spatial.test.ts`), headless SwiftShader `tree-culling-qa.mjs`, M5 Metal `world-performance-qa.mjs` (`8.23 ms` GPU p50) |
| `RB-2` | P0 | **RESOLVED (Local & Workflow Ready; Remote Full Release CI Trigger Pending)** | `.github/workflows/tideland-ci.yml`, `scripts/ci-routing.mjs`, `tests/ci-routing.test.ts` | `tests/ci-routing.test.ts` (`17/17`), `node --check`, headless SwiftShader runs of `tree-culling-qa.mjs`, `cp03-cp05-integration-qa.mjs`, `cp06-living-world-qa.mjs`, `cp07-diversity-qa.mjs` |
| `RB-3` | P0 | **RESOLVED** | `docs/RELEASE-NOTES-v0.18.0-DRAFT.md`, `docs/worklog/2026-12-16/GEMINI-AUDIT-HANDOFF-v0.18.0.md`, `outputs/day-sprint/2026-12-16/owner-approval-gallery/index.html`, `scripts/cp06-living-world-qa.mjs` | Two repeated M5 Metal 35-sample `cp06-living-world-qa.mjs` runs replacing 4–5 sample claims; exact `71,538` `searsia_lucida` tris and `COMPRESSED_RGBA_BPTC_UNORM_EXT` (`36492` / `BC7`/`BPTC`) labels |
| `EX-1` | P0 | **RESOLVED** | `src/rendering/worldDiversity.ts`, `src/rendering/environment.ts`, `tests/world-diversity.test.ts`, `scripts/cp07-diversity-qa.mjs` | Selected single `LOD1` per landmark (`<= 32` Dev Island logical landmarks instead of `96` triple-LOD stacked instances); separated logical placements from material sub-batches |
| `EX-2` | P0 | **RESOLVED** | `src/rendering/worldDiversity.ts`, `src/rendering/environment.ts`, `src/app/GameApp.ts`, `tests/world-diversity.test.ts` | Fixed `mergeCompatibleGeometries` mixed-geometry leak and error rollback disposal; added `developmentDiversityLoadToken`, `developmentTreeSmallImpostorToken`, `Environment.isDisposed`, and rapid toggle soak in `cp07-diversity-qa.mjs` |
| `EX-4` | P1 | **RESOLVED** | `src/rendering/environment.ts`, `tests/rb1-vegetation-correctness.test.ts` | Added shared `applyCandidateBarkMaterial` iterating `batch.lodMeshes` (`LOD0`–`LOD2`) and restoring per-LOD original materials on revert/dispose |
| `EX-3` | P1 | **MITIGATED & SAFELY DEFERRED** | `src/rendering/worldDiversity.ts`, `src/rendering/environment.ts`, `tests/world-diversity.test.ts` | Kept CP07 strictly disabled in ordinary worlds; added `64 m` spatial cell + distance/frustum culling (`713,072` tris / `13` draws in Dev Island forest view); deferred production promotion until `searsia_lucida` (`71,538` tris/shrub) is decimated to `<= 2k–4k` tris |
| `EX-5` | P2 | **IMPROVED (Pilot Remains Isolated)** | `src/rendering/impostorBillboard.ts`, `src/rendering/environment.ts`, `tests/impostor-billboard.test.ts` | Enabled `frustumCulled = true` with expanded billboard bounding sphere, cell UV edge clamping, `4×` anisotropy, and idempotent `TreeImpostorLayer.dispose()`; octahedral multi-elevation blending & Castaño mipmaps deferred before forest promotion |
| `EX-6` | P2 | **RESOLVED** | `scripts/prepare-development-ktx2-family.mjs` | Removed hardcoded `/tmp` paths, added `--toktx`, `--ktx-lib`, `--sources-dir`, `--dry-run` + `TOKTX_BIN`/`KTX_LIB` env vars, probed `toktx v4.4.2 --help` capabilities dynamically (`normalize=true`, `threads=true`) |

---

## Detailed Remediation Verification

### RB-1 — Ordinary-World Vegetation Correctness
- **Camera-change invalidation:** Added `cameraNeedsVegetationRecull(...)` in `src/rendering/vegetationSpatial.ts` so position deltas `> 4 m`, view direction deltas `> ~8°` (`dot < 0.99`), or FOV deltas `> 0.5°` immediately reset `this.cullClock = 0` inside `Environment.update(...)`.
- **Off-screen shadow preservation:** Added `nearbyShadowKeepRadius(...)` (`80 m` 360° keep radius when `shadow.camera.right = 72 m` and shadows are enabled; `28 m` when shadows are disabled) across both cell queries and per-tree frustum checks so nearby off-screen trees casting shadows onto the view remain rendered.
- **Falling-tree instance ownership:**
  - `shouldRenderTreeInCull(...)` keeps active `fallingTrees` visible (`renderIndex >= 0`) and frozen at their fall LOD regardless of camera rotation or distance until the 3.25 s fall completes.
  - Culled trees reset `tree.renderIndex = -1` and `ref.index = -1`; `hits`, `syncNodes`, and `fallingTrees` loops guard against `renderIndex < 0`.
  - `fallTree(...)` sets `this.cullClock = 0`; compaction computes `computeFallingTransform(...)` directly instead of flashing upright matrices; `removeTreeInstance(...)` swaps `batch.masses` consistently alongside `trunks` and `crowns`.
- **M5 Hardware Impact:** Measured at `1280×720` (`High`, seed `731942`, spawn, VSync off): `8.23 ms` GPU `p50` / `11.08 ms` `p95` (`120` valid timer samples), `490` draws, `2,363,492` triangles (`491` visible trees `[12, 54, 425]`), `0` errors. Note: cold-browser `menuReadyMs` was `7199 ms` (`precompileTimedOut: true`, vs `<= 5500 ms` budget limit -> `16/17` budget checks passed; reported transparently without altering budgets).

### EX-1 & EX-2 — `WorldDiversityLayer` & Async Lifecycle Safety
- `WorldDiversityLayer.addLandmarkAsset` selects `LOD1 ?? LOD0 ?? asset`, preventing stacked multi-LOD rendering (`32` logical Development Island landmarks, down from `96` stacked sub-instances).
- `WorldDiversityStats` cleanly separates logical placement counts (`understoryInstances`, `landmarkInstances`) from material sub-batch counts (`materialBatches`, `understorySubInstances`, `landmarkSubInstances`).
- `mergeCompatibleGeometries` uses a `finally` cleanup `Set` over all intermediate and unused geometries; `addInstancedGroups` cleans up all partial geometries/materials on failure and ignores duplicate asset keys; `WorldDiversityLayer.dispose()` and `TreeImpostorLayer.dispose()` are idempotent and track textures without double disposal.
- `GameApp.loadDevelopmentTreeSmallImpostor` and `GameApp.setDevelopmentDiversity` use `Promise.allSettled`, cancellation tokens (`developmentTreeSmallImpostorToken`, `developmentDiversityLoadToken`), and `Environment.isDisposed` guards, disposing superseded textures/GLTF scenes immediately.

### Open Pre-Release Gates Required Before Tagging `v0.18.0`
1. **Remote Full Release CI Pass:** Run `.github/workflows/tideland-ci.yml` (`full-release`) on the final SHA including `Tech Tree QA (49 assertions)`, `Historical Archive Compatibility QA`, and `Legacy v0.16 Rock Parity`. *(Note: prior remote CI #354 on `f4615b25` had all jobs green except `Tech Tree QA` failure after 57m39s on SwiftShader and skipped Archive/Parity by dev routing.)*
2. **Owner Visual Approvals (Roman):** Review updated `outputs/day-sprint/2026-12-16/owner-approval-gallery/index.html` for `CP03`, `CP05`, `CP06`, and `CP07` (with `CP07` recommended to remain Development Island-only for `v0.18.0` until `searsia_lucida` decimation).
3. **Interactive Manual Pointer Lock Check & Windows RTX 5060 Verification:** Complete `docs/worklog/2026-12-16/WINDOWS-RTX5060-VALIDATION-CHECKLIST.md` before bumping `package.json` / `src/config/version.ts`, merging to `main`, and tagging `v0.18.0`.
