# Tideland v0.18.0 — Final Release Stabilization (Windows 11 / RTX 5060)

- **Date:** `2026-12-16`
- **Branch:** `dev/v0.18.0-living-world` (single canonical dev branch; `main` unchanged at `f1f2e4ea0bfdaebe1b18a6ddc2b148a9d3f02afe`, 30 historical tags intact, `package.json` version unchanged at `0.17.0`)
- **Starting audited HEAD:** `21d2663d04b6529aa09ec2ac75957fd7b8f975da` (CI #355 `49765419571`)
- **Environment:** Windows 11 Pro (`10.0.26200`), Intel Core i5-11400F (6C/12T), **NVIDIA GeForce RTX 5060** (driver `621.40`, `8151 MiB`, ANGLE D3D11), portable Node `v22.24.0`, Playwright HeadlessChrome `153.0.8010.12` (system Chrome `158.0.8127.108`).
- **Release verdict:** **NOT READY** (pending exact-SHA CI run, clean Apple M5 re-measurement, manual interactive Pointer Lock check, `1920×1080` + headed `Tech Tree QA`, owner visual candidate approvals, and mandatory `tier=full-release` CI after owner-authorized release preparation).

## 1. Missing MacBook M5 Local Artifacts (Strictly Separated)

The following MacBook-local artifacts are NOT committed in Git at `21d2663d` and cannot be read from Windows:
- `evidence/m5/cp02-m5-final-performance.json` (previously reported `16/17`, `menuReadyMs: 7199 ms`, `precompileTimedOut: true`, recorded `build.commit: fc62de551e1f8808ba2f7e115eaf66903d078a22-dirty` — NOT clean `21d2663d` evidence).
- `outputs/day-sprint/**` (including MacBook `owner-approval-gallery/index.html`).
- GitHub Actions job logs return HTTP `403` without an auth token on this environment (job statuses were verified via GitHub REST API).

Apple M5 measurements and Windows RTX 5060 measurements are kept strictly separate.

## 2. CI #355 (`49765419571`) Root Causes & Stabilization Fixes

| Job (CI #355) | Status on `21d2663d` | Root Cause | Fix & Local Verification |
| --- | --- | --- | --- |
| `Development Island (rendering)` (`153313510183`) | FAILED (`27.68m`) | `cp06-living-world-qa.mjs:86` hit `30 s` screenshot timeout. Local SwiftShader reproduction further uncovered that `setDevelopmentAtmosphereProfile('water','candidate')` loads `2048 px` `foam-001`+`foam-003` asynchronously (`54.8 s` unawaited!) and queues `7+` heavy frames (~`18 s/frame` CPU SwiftShader), causing even `120 s` screenshots to hang. | Split into parallel `cp06-living-world-qa` CI job (`30/24m`); added explicit `foamMasksEnabled` wait, `withPausedRaf` + `gl.finish()` + 1px `readPixels` flush before screenshots, `setGpuSamplingIntervalForTest(1)` only when `minGpuSamples > 0`, and `textureQuality: 512` + `sampleFrames: 1` **only** under software `swiftshader` (hardware keeps `High` / `2048 px` / `240` frames / `>=35` GPU samples). Verified **PASS** on SwiftShader (`7m2s`, all 3 profiles) and RTX 5060 `d3d11`. |
| `Development Island (vegetation)` (`153313510206`) | FAILED (`37.98m`) | `tree-culling-qa.mjs:76` timed out waiting `30 s` for `fallingTrees === 0` under capped `dt = 0.1 s` / slow SwiftShader. Local SwiftShader reproduction also hit a `30 s` click timeout on `[data-action="continue"]` after reload because the menu backdrop island kept busy on SwiftShader. | Split into parallel `tree-culling-cp07-qa` CI job (`40/33m`); added read-only `fallingTreeDiagnostics` + `fallingTreeStateForTest()` (`8dccdbe`), replaced fixed `30 s` wait with progress-aware watcher (`fallStallMs=30000`, `fallMaxWaitMs=150000`, gameplay timing untouched!), and paused `rAF` strictly around the post-reload `[data-action="continue"]` click. Verified **PASS** on RTX 5060 (`37 s`, `2075 ms / 123 frames`) and SwiftShader (`5m50s`, `17166 ms / 12 frames`, all 10 checks incl. save/reload). |
| `Material QA (shared mandatory)` (`153313510248`) | FAILED (`31.33m`) | `cp03-cp05-integration-qa.mjs:28` timed out waiting `120 s` for `window.__TIDELAND`. | Split into parallel `cp03-cp05-integration-qa` CI job (`30/24m`); raised startup timeout to `360 s` with loading-stage diagnostics, replaced fixed waits with `waitFrames`/state waits, added capability-aware KTX2/WebP verification (requires valid compressed textures + 11 mips + `fallbackReason === null` when supported; requires clean WebP fallback + unsupported reason + zero HTTP>=400 `.ktx2` otherwise). Verified **PASS** on RTX 5060 (`27 s`) and SwiftShader (`4m8s`, 7/7 `ktx2-compressed` / `BC7 36492`). |

*(Note: In CI #355, all 6 material shards `47.65–71.53m`, Tech Tree `76.2m`, World, Save, Interface, Geometry/Collision, Island World, Prod QA-bridge, and Website passed; Archive Compatibility and Legacy v0.16 Rock Parity were skipped by dev routing.)*

## 3. EX-1 & EX-2 Findings (`8dccdbe`)

- **EX-1 (binary GLB verified):** All 4 landmark GLBs contain a single `LOD1` group with 3 material primitives (`coastal_boulder_a` `3/50`, `driftwood_a` `3/148`, `alpine_rock` `3/50`, `cliff_slab_a` `3/98`). Therefore `24` sub-instances for `8` logical placements is expected material splitting, NOT overlapping LODs. Added `selectSingleLandmarkLod()` (throws on ambiguous multi-`LOD\d+` fallback), unit test over real GLBs, and `landmarkSubInstances === landmarkInstances * 3` assertion in `cp07-diversity-qa.mjs`.
- **EX-2 (ownership defects fixed):** Tagged shared alpha-coverage textures (`tidelandSharedAlphaCoverage = true`) so `WorldDiversityLayer` does not double-own/dispose them; hardened `addInstancedGroups` catch-path disposal; disposed unowned GLTF scenes in `GameApp.makeWorld()` and `setDevelopmentDiversity()` via `environment.activeTextureUuids()`.

## 4. Step 4 Startup Profiling & RTX 5060 Benchmark (Exact Clean `49f0117`)

**Important discovery:** `GameApp.loadingStage()` records `deltaMs` *before* executing the work that follows it, shifting printed stage labels by one step. Across `git diff 6c5944a..21d2663`, **no** ordinary-world terrain/noise/tree/grass generation code changed (`src/terrain/**`, `populateTrees`, `populateGrass`, `populateRocks`, `populateShore` unchanged), so no CPU regression was introduced between `6c5944a` and `21d2663d` — no budget was raised and no speculative terrain rewrite was performed.

**RTX 5060 (`d3d11`) Startup Profile (3× cold + 3× warm, `seed 731942`, `precompileTimedOut: false` on all 6 runs):**
- Cold (`#1/#2/#3`): `14,840 / 14,932 / 14,615 ms` (`new Environment`: `2,247–2,297 ms`, `populateGrass`: `739–823 ms`, `GLTF loads`: `570–601 ms`, `physics/weather/wildlife`: `296–314 ms`, `stations/structures/raycast`: `703–749 ms`, `compileAsync`: `1,349–1,509 ms`, `8 warmup views`: `4,096–4,182 ms`).
- Warm (`#1/#2/#3`): `6,734 / 6,824 / 6,834 ms` (`new Environment`: `2,098–2,151 ms`, `populateGrass`: `737–745 ms`, `GLTF loads`: `475–512 ms`, `physics/weather/wildlife`: `271–276 ms`, `stations/structures/raycast`: `652–808 ms`, `compileAsync`: `502–540 ms`, `8 warmup views`: `451–505 ms`).

**RTX 5060 (`d3d11`) World Performance QA (`480` frames, `High`, `seed 731942`, VSync OFF, `1280×900` viewport / `1280×720` render target, `0` errors):**
- GPU `p50: 2.426 ms`, `p95: 3.830 ms` (`120` valid samples, `0` dropped, `0` disjoint)
- RAF avg: `222.3 FPS` (`4.498 ms`, 1% low `147.9 FPS`, CPU-bound)
- Scene match with M5: `490` draw calls, `2,363,492` triangles, `491` visible trees `[12, 54, 425]`, `59` scene textures / `27,262,076 B` (`26.0 MiB`, complete estimate, separate from unmeasured physical VRAM)
- `check-performance-budget.mjs` against M5 profile: `14/17` PASS (expected renderer mismatch `RTX 5060 D3D11` vs `Apple M5 Metal`, plus cold `menuReadyMs: 13,318 ms > 5,500 ms` and `inGameStartupMs: 464 ms > 350 ms`).

## 5. Additional Observations (Non-Blocking)

- **Windows CRLF checkout:** System `core.autocrlf = true` without `.gitattributes` converts `.gltf` JSONs to CRLF on checkout (`i/lf w/crlf`), failing byte-size checks in `verify-fern-02-assets.mjs` (`21202 !== 20042`) and `verify-selected-static-props.mjs` (`2792 !== 2638`). Git index bytes match exactly (`20042`, `2638`). Assets and verifiers were left untouched.
- **Minor UI polish noted from RTX 5060 screenshots:**
  - `F4` Materials panel omits spacing/line-break between vegetation status and `BIOME DIVERSITY` label (`instancesBIOME DIVERSITY` / `activeBIOME DIVERSITY`).
  - Bottom-right toast notifications (`Test world`, `God mode ON`, `+1 WOOD`) overlap the right-hand vitals HUD panel at `1280×720`.
- **D3D11 HLSL compiler warnings (non-fatal, 0 errors):** `X3595` (gradient in loop) and `X4000` (`f_ApplyFXAA` potentially uninitialized) in `world-performance-qa.mjs`.
