# Tideland v0.18.0 — Windows NVIDIA RTX 5060 Validation Checklist

**Purpose:** Final hardware validation checklist for Roman on Windows 11/10 with NVIDIA RTX 5060 (DX11/DX12 ANGLE), complementing Apple M5 Metal measurements before merging `dev/v0.18.0-living-world` to `main` and tagging `v0.18.0`.

## Prerequisites

1. Fetch and check out the exact audited candidate commit on `dev/v0.18.0-living-world` (verify `git rev-parse HEAD` matches the CI-validated candidate SHA).
2. Use Node.js 22 (`npm ci`), ensure Google Chrome desktop is installed, and verify hardware ANGLE GPU acceleration (`chrome://gpu`).
3. Build both bundles before browser checks:
   - Production smoke: `VITE_TIDELAND_QA=0 npm run build` -> verify `check-no-qa-bridge.mjs` passes (`window.__TIDELAND` excluded).
   - QA bundle: `VITE_TIDELAND_QA=1 npm run build`.

## Hardware Acceptance Checks

- [ ] **1. Hardware & Extension Identity**
  - Verify `renderer` reports `ANGLE (NVIDIA, NVIDIA GeForce RTX 5060 ...)` (no SwiftShader/WARP fallback).
  - Verify `EXT_disjoint_timer_query_webgl2` returns `>= 30` valid settled GPU timer samples (`droppedDelta === 0`, `disjointDelta === 0`).

- [ ] **2. Ordinary World High/Spawn & Forest Pan Benchmark (RB-1 / CP02 / CP03)**
  - Run `node scripts/world-performance-qa.mjs` at `1280×720` (`DPR 1`, `High`, VSync off, seed `731942`) and repeat at `1920×1080` desktop native resolution.
  - Record GPU `p50Ms`, `p95Ms`, `drawCalls`, `triangles`, `inGameStartupMs`, and console/WebGL errors.
  - Manually spin camera rapidly 180° in Dense Forest and look with sun behind player: confirm zero tree pop-in delay (`RB-1`) and off-screen tree shadows remain intact on terrain.
  - Chop a tree and turn 180° away mid-fall: confirm neighboring live trees do not tilt, warp, or disappear.

- [ ] **3. Interactive Manual Pointer Lock & Controls (P0 Release Gate)**
  - Launch normal production build (`VITE_TIDELAND_QA=0` via `vite preview --port 4173`), click `New World`, click canvas cleanly: verify immediate Pointer Lock capture, mouse look, `Tab` inventory open/close, `Esc` pause/resume, `F1` help, `F3` FPS overlay, and no spurious pause triggers (`IntentionalPointerUnlock`).
  - Save, reload page, click `Continue`, verify canvas focus + `Tab` inventory works immediately on first press.

- [ ] **4. Full Tech Tree Playthrough (49 Assertions)**
  - Run `npm run test:tech-tree` headed against NVIDIA RTX 5060 QA build (or complete interactive playtest through Workbench T1/T2/T3, Furnace, Quarry Plate Rig, Quarry Maul, death/respawn, and reload). Confirm zero timeouts and `0` console/WebGL errors.

- [ ] **5. CP05 KTX2 Transcode & 7-Family Surface Check (`scripts/cp03-cp05-integration-qa.mjs`)**
  - Verify `prefer-ktx2` transcodes to NVIDIA D3D BC7 (`COMPRESSED_RGBA_BPTC_UNORM_EXT`, format `36492`) cleanly with `fallbackReason === null` and `11` mips at `1024 px` across all 7 families (`rock-face`, `coast-sand-01`, `forrest-ground-01`, `snow-03`, `pine-bark`, `wood-planks`, `corrugated-iron`), and verify WebP fallback on restore.
  - Switch `pine-bark` candidate in Test World / Development Island and inspect trees across `LOD0` (< 60 m), `LOD1` (60–154 m), and `LOD2` (> 154 m): confirm candidate bark stays consistent across all 3 LODs (`EX-4`) and restores cleanly on Original.

- [ ] **6. CP06 Water, Coastal Foam & Storm Wetness (`scripts/cp06-living-world-qa.mjs`)**
  - Run headed `cp06-living-world-qa.mjs` (`TIDELAND_QA_HEADED=1 TIDELAND_QA_ANGLE=d3d11`): confirm `>= 35` valid GPU samples for Original Clear, Candidate Clear, and Candidate Storm, plus visual check of coastal Beer-Lambert absorption, shoreline swash surge, low-sun Mie glow, and wet sand sheen.

- [ ] **7. CP03 Impostor & CP07 Development Island Diversity (`scripts/cp07-diversity-qa.mjs`)**
  - Inspect `tree_small_02` impostor switch at `26 m / 22 m` in Development Island Forest (`EX-5`).
  - Toggle `CP07 Biome Diversity` on/off, toggle repeatedly across Coast/Forest, confirm single-LOD landmarks (`<= 32`), spatial culling active, no triple-LOD z-fighting (`EX-1`), and verify ordinary worlds show zero CP07 batches (`EX-3`).
