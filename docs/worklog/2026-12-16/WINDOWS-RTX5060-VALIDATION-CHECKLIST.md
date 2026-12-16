# Tideland v0.18.0 — Windows NVIDIA RTX 5060 Validation Checklist

**Purpose:** Final hardware validation checklist for Roman on Windows 11/10 with NVIDIA RTX 5060 (DX11/DX12 ANGLE), complementing Apple M5 Metal measurements before merging `dev/v0.18.0-living-world` to `main` and tagging `v0.18.0`.

## Prerequisites

1. Fetch and check out the exact audited candidate commit on `dev/v0.18.0-living-world` (verify `git rev-parse HEAD` matches the CI-validated candidate SHA).
2. Use Node.js 22 (`npm ci`), ensure Google Chrome desktop is installed, and verify hardware ANGLE GPU acceleration (`chrome://gpu`).
3. Build both bundles before browser checks:
   - Production smoke: `VITE_TIDELAND_QA=0 npm run build` -> verify `check-no-qa-bridge.mjs` passes (`window.__TIDELAND` excluded).
   - QA bundle: `VITE_TIDELAND_QA=1 npm run build`.

## Hardware Acceptance Checks

- [x] **1. Hardware & Extension Identity** *(automated headless Chrome 153 / `d3d11` on clean `49f0117`, 2026-12-16)*
  - Verified `renderer` reports `ANGLE (NVIDIA, NVIDIA GeForce RTX 5060 (0x00002D05) Direct3D11 vs_5_0 ps_5_0, D3D11)`.
  - Verified `EXT_disjoint_timer_query_webgl2` returns `120` valid settled GPU timer samples (`droppedDelta === 0`, `disjointDelta === 0`).

- [ ] **2. Ordinary World High/Spawn & Forest Pan Benchmark (RB-1 / CP02 / CP03)** *(automated `1280×900` viewport / `1280×720` render target passed; `1920×1080` + manual visual spin still open)*
  - Automated `world-performance-qa.mjs` (`seed 731942`, `High`, VSync off, `480` frames, clean `49f0117`): GPU `p50: 2.426 ms`, `p95: 3.830 ms`, RAF `222.3 FPS` (`4.498 ms`, 1% low `147.9 FPS`), `490` draws, `2,363,492` tris, `59` scene textures / `27,262,076 B`, `precompileTimedOut: false`, `menuReadyMs: 13318 ms` (cold), `inGameStartupMs: 464 ms`, `0` errors. Automated `tree-culling-qa.mjs` passed all `10` checks (`37 s`, `falling tree settled in 2075ms wall`, `123` frames, save/reload intact).
  - **Still open:** `1920×1080` desktop run, manual 180° rapid camera spin & tree-fall visual check in Dense Forest.

- [ ] **3. Interactive Manual Pointer Lock & Controls (P0 Release Gate)**
  - Launch normal production build (`VITE_TIDELAND_QA=0` via `vite preview --port 4173`), click `New World`, click canvas cleanly: verify immediate Pointer Lock capture, mouse look, `Tab` inventory open/close, `Esc` pause/resume, `F1` help, `F3` FPS overlay, and no spurious pause triggers (`IntentionalPointerUnlock`).
  - Save, reload page, click `Continue`, verify canvas focus + `Tab` inventory works immediately on first press.

- [ ] **4. Full Tech Tree Playthrough (49 Assertions)**
  - Run `npm run test:tech-tree` headed against NVIDIA RTX 5060 QA build (or complete interactive playtest through Workbench T1/T2/T3, Furnace, Quarry Plate Rig, Quarry Maul, death/respawn, and reload). Confirm zero timeouts and `0` console/WebGL errors.

- [ ] **5. CP05 KTX2 Transcode & 7-Family Surface Check (`scripts/cp03-cp05-integration-qa.mjs`)** *(automated 7-family KTX2 transcode passed on RTX 5060 `d3d11`, 27 s; manual `pine-bark` visual LOD0–LOD2 inspection still open)*
  - Automated `cp03-cp05-integration-qa.mjs` verified `EXT_texture_compression_bptc` + `WEBGL_compressed_texture_s3tc`, all 7 families transcoded to `BC7` (`36492`), `4,194,384 B` compressed vs `16,777,212 B` decoded RGBA8 WebP estimate, `fallbackReason: null`, `0` errors.
  - **Still open:** manual visual inspection of `pine-bark` across `LOD0`–`LOD2` and WebP restore.

- [ ] **6. CP06 Water, Coastal Foam & Storm Wetness (`scripts/cp06-living-world-qa.mjs`)** *(automated headless RTX 5060 `d3d11` passed, 26 s; headed visual sign-off still open)*
  - Headless `cp06-living-world-qa.mjs` (`d3d11`, `240` frames, `120` valid GPU samples each, `0` disjoint): Original Clear `0.859 ms p50` (`157` draws), Candidate Clear `0.861 ms p50` (`157` draws), Candidate Storm `0.900 ms p50` (`145` draws). *(Note: cumulative `droppedCount` was `4/4/11`.)*
  - **Still open:** headed owner visual review of coastal absorption, swash surge, low-sun Mie glow, and wet sand sheen.

- [ ] **7. CP03 Impostor & CP07 Development Island Diversity (`scripts/cp07-diversity-qa.mjs`)** *(automated headless RTX 5060 `d3d11` passed, 47 s; owner visual review & ordinary-world promotion decisions still open)*
  - Automated `cp07-diversity-qa.mjs` verified `landmarkInstances: 8` / `landmarkSubInstances: 24` (3 material primitives per `LOD1`), `understoryInstances: 52`, `713,072` tris / `13` draws in Forest view, rapid toggle soak, `0` errors.
  - **Still open:** owner visual review of `tree_small_02` impostor (`26/22 m`), CP07 candidates, and keeping `searsia_lucida` / CP07 isolated from ordinary worlds until decimation.
