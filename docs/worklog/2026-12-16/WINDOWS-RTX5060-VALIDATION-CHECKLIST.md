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

- [x] **2. Ordinary World High/Spawn & Forest Pan Benchmark (RB-1 / CP02 / CP03)** *(automated `720p` passed on clean `49f0117`; owner-reported `1080p High` session passed: `262.3 RAF FPS`, `188 FPS 1% low`)*
  - Automated `world-performance-qa.mjs` (`seed 731942`, `High`, VSync off, `480` frames, `1280×720` render target, clean `49f0117`): GPU `p50: 2.426 ms`, `p95: 3.830 ms`, RAF `222.3 FPS` (`4.498 ms`, 1% low `147.9 FPS`), `490` draws, `2,363,492` tris, `59` scene textures / `27,262,076 B`, `precompileTimedOut: false`, `menuReadyMs: 13318 ms` (cold), `inGameStartupMs: 464 ms`, `0` errors. Automated `tree-culling-qa.mjs` passed all `10` checks (`37 s`, `falling tree settled in 2075ms wall`, `123` frames, save/reload intact).
  - **1080p High Windows Session (reported 2026-12-17):** `262.3 RAF FPS`, `188 FPS 1% low` at `1080p High`. *(Transparent provenance note: raw unpushed Windows-local JSON/logs from the 1080p session on the Windows machine are not accessible in this macOS worktree.)*

- [x] **3. Interactive Manual Pointer Lock & Controls (P0 Release Gate)** *(PASS — verified manually by Roman 2026-12-17)*
  - Manual interactive test confirmed Pointer Lock engagement, `Escape` pause/resume, `Tab` inventory open/close, tree chopping, rapid 180° rotation, and save/reload (`PASS`).

- [x] **4. Full Tech Tree Playthrough (49/50 Assertions)** *(Tech Tree `50/50` reported on Windows RTX 5060 session, 2026-12-17; CI Full Release QA `tech-tree-qa` still mandatory on release candidate)*
  - Tech Tree `50/50` passed on Windows RTX 5060. *(Note: unpushed raw Windows session logs remain on the Windows host and are not present locally in git.)*

- [x] **5. CP05 KTX2 Transcode & 7-Family Surface Check (`scripts/qa/rendering/cp03-cp05-integration-qa.mjs`)** *(automated 7-family KTX2 transcode passed on RTX 5060 `d3d11`, 27 s; Roman visual sign-off 13/13 screenshots PASS; WebP defaults preserved in ordinary worlds)*
  - Automated `cp03-cp05-integration-qa.mjs` verified `EXT_texture_compression_bptc` + `WEBGL_compressed_texture_s3tc`, all 7 families transcoded to `BC7` (`36492`), `4,194,384 B` compressed vs `16,777,212 B` decoded RGBA8 WebP estimate, `fallbackReason: null`, `0` errors. Roman explicitly confirmed 2026-12-17 keeping `CP05` isolated from ordinary worlds.

- [x] **6. CP06 Water, Coastal Foam & Storm Wetness (`scripts/qa/rendering/cp06-living-world-qa.mjs`)** *(automated headless RTX 5060 `d3d11` passed, 26 s; Roman visual sign-off 13/13 screenshots PASS; preview flags remain isolated)*
  - Headless `cp06-living-world-qa.mjs` (`d3d11`, `240` frames, `120` valid GPU samples each, `0` disjoint): Original Clear `0.859 ms p50` (`157` draws), Candidate Clear `0.861 ms p50` (`157` draws), Candidate Storm `0.900 ms p50` (`145` draws). *(Note: cumulative `droppedCount` was `4/4/11`.)* Roman explicitly confirmed 2026-12-17 keeping `CP06` experimental flags isolated from ordinary worlds.

- [x] **7. CP03 Impostor & CP07 Development Island Diversity (`scripts/qa/rendering/cp07-diversity-qa.mjs`)** *(automated headless RTX 5060 `d3d11` passed, 47 s; Roman visual sign-off 13/13 screenshots PASS & explicit directive 2026-12-17 keeping CP03/CP07 isolated)*
  - Automated `cp07-diversity-qa.mjs` verified `landmarkInstances: 8` / `landmarkSubInstances: 24` (3 material primitives per `LOD1`), `understoryInstances: 52`, `713,072` tris / `13` draws in Forest view, rapid toggle soak, `0` errors. Roman explicitly approved keeping `CP03` impostor and `CP07` diversity isolated from ordinary worlds.
