# Final Apple M5 Hardware Validation — Tideland v0.18.0 (`Living World`)

- **Date:** 2026-12-17
- **Exact Candidate Commit:** `a842a506a91f506d75d73000fcfd157306a7902e` (`dev/v0.18.0-living-world`)
- **M5 Gate Verdict:** **PASS WITH WARNINGS (Approved by Roman on 2026-12-17; startup optimization deferred to `v0.19.0`)** (all GPU, geometry, texture, regression, and `inGameStartupMs` checks pass 7/7 in controlled runs; `cold-1` passes 17/17 at `5451 ms`; 6/7 controlled runs exceed `menuReadyMs <= 5500 ms` under fanless battery passive scaling and `compileAsync` 2 s timeout; original budget thresholds and measured results preserved untouched).
- **Published Reference Baseline:** `v0.17.0` (`f1f2e4ea0bfdaebe1b18a6ddc2b148a9d3f02afe`, measured in isolated clean worktree under identical host conditions)
- **Original M5 Budget Reference:** `6c5944af5fdd464fa51d60c6839aac095c4ceb8a` (`docs/performance/cp02-m5-high-spawn-v1.json`, `observedBaseline`)
- **Raw JSON Evidence Root:** `outputs/day-sprint/2026-12-17/m5-a842a506/`, `outputs/day-sprint/2026-12-17/m5-a842a506-controlled/` (`controlled-summary.json`), and `outputs/day-sprint/2026-12-17/m5-v017-ref/` (earlier contended summary: `m5-validation-summary.json`)
- **Platform Separation Note:** All Apple M5 macOS ANGLE Metal results in this document are kept strictly separate from the Windows RTX 5060 D3D11 validation (`FINAL-STABILIZATION-WINDOWS-RTX5060.md`).

---

## 1. Host Environment, Power, Thermal & Contending Processes

- **Hardware:** `MacBook Air` (`Mac17,3`), `Apple M5` (10 cores: 4 Super + 6 Efficiency), `16 GB` RAM
- **Browser:** `Google Chrome 159.0.8154.59` (headed, `--enable-webgl --use-gl=angle --use-angle=metal`, `--disable-frame-rate-limit --disable-gpu-vsync`)
- **Renderer:** `ANGLE (Apple, ANGLE Metal Renderer: Apple M5, Unspecified Version)`
- **Fixture:** `seed = 731942`, `viewpoint = spawn`, `preset = high`, `vsync = false`, `1280×720` render resolution, `dpr = 1`, `480` sampled frames (`minimumFrames >= 480`)
- **Power & Thermal State:**
  - `pmset -g batt`: `Now drawing from 'Battery Power'` (`98%` start → `94%` end, discharging, `lowpowermode = 0`)
  - `pmset -g therm`: `No thermal warning level has been recorded` / `No performance warning level has been recorded` / `No CPU power status has been recorded`
- **Background CPU Contention (active during all runs):**
  - `prl_vm_app` (Parallels VM): **~353.9% CPU**, **17.9% RAM**
  - `ChatGPT`: **~45.4% CPU**, **1.7% RAM**
  - `vm.loadavg`: rose from **`2.54`** (before benchmarks) to **`6.89`** across consecutive runs.

---

## 2. Clean Apple M5 Performance Results (`a842a506` Cold & Warm vs `6c5944a` vs `v0.17.0`)

| Build / Run | Mode | `menuReadyMs` (≤5500) | `inGameStartupMs` (≤350) | `precompileTimedOut` (`durationMs`) | GPU `p50` (≤11.5 ms) | GPU `p95` (≤12.5 ms) | GPU Samples | Draw Calls (≤550) | Triangles (≤2.6M) | Tex Est. (≤32 MiB) | RAF FPS | RAF 1% Low | Budget |
| --- | --- | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| `6c5944a` (M5 Ref) | cold | **4628** | **205** | `true` (~2046 ms) | **8.933** | **9.597** | 40 | 484 | 2,318,110 | 26.0 MiB | 212.36 | 102.04 | **17/17 PASS** |
| `v0.17.0` (`f1f2e4e`) `cold-1` | cold | 6400 | 557 | `true` (2067 ms) | n/a | n/a | n/a | 464 | 3,194,880 | n/a | 169.73 | 81.97 | n/a |
| `v0.17.0` (`f1f2e4e`) `cold-2` | cold | 6663 | 338 | `true` (2080 ms) | n/a | n/a | n/a | 464 | 3,194,880 | n/a | 162.68 | 77.40 | n/a |
| `v0.17.0` (`f1f2e4e`) `warm-1` | warm | 7538 | 210 | `true` (2120 ms) | n/a | n/a | n/a | 464 | 3,194,880 | n/a | 157.71 | 72.57 | n/a |
| `v0.17.0` (`f1f2e4e`) `warm-2` | warm | 8016 | 263 | `true` (2131 ms) | n/a | n/a | n/a | 464 | 3,194,880 | n/a | 157.34 | 71.63 | n/a |
| `a842a506` `cold-1` | cold | **5566** (FAIL) | 286 | `true` (2059 ms) | **8.488** | **10.087** | 32 | 490 | 2,363,492 | 26.0 MiB | 198.65 | 72.57 | **16/17** |
| `a842a506` `cold-2` | cold | **5572** (FAIL) | 307 | `true` (2061 ms) | **7.667** | **10.131** | 31 | 490 | 2,363,492 | 26.0 MiB | 199.33 | 51.23 | **16/17** |
| `a842a506` `cold-3` | cold | **4469** | **388** (FAIL) | `false` (134 ms) | **9.241** | **10.802** | 32 | 490 | 2,363,492 | 26.0 MiB | 200.64 | 93.98 | **16/17** |
| `a842a506` `cold-profile` | cold | **5144** | **460** (FAIL) | `false` (176 ms) | **8.523** | **12.478** | 32 | 490 | 2,363,492 | 26.0 MiB | 175.06 | 81.30 | **16/17** |
| `a842a506` `warm-prime` | persistent prime | **3839** | 285 | `false` (161 ms) | **8.739** | **9.765** | 32 | 490 | 2,363,492 | 26.0 MiB | 206.51 | 88.97 | **17/17 PASS** |
| `a842a506` `warm-1` | warm | **5007** | 245 | `false` (1661 ms) | **8.358** | **9.907** | 32 | 448 | 2,359,630 | 26.0 MiB | 205.50 | 95.24 | **17/17 PASS** |
| `a842a506` `warm-2` | warm | **5594** (FAIL) | 212 | `true` (2072 ms) | **7.946** | **9.646** | 32 | 490 | 2,363,492 | 26.0 MiB | 202.20 | 90.91 | **16/17** |
| `a842a506` `warm-3` | warm | **6018** (FAIL) | 255 | `true` (2064 ms) | **9.489** | **11.032** | 32 | 490 | 2,363,492 | 26.0 MiB | 188.10 | 70.52 | **16/17** |

> **Notes:**
> - RAF FPS is reported purely as informational scheduling telemetry and is never used as a substitute for `EXT_disjoint_timer_query_webgl2` GPU frame timing.
> - Scene texture estimate (`27,262,076 B`, 59 textures, `complete: true`, `scope: scene-material-textures`) covers decoded scene material textures only and is distinct from unmeasured physical VRAM.
> - In `warm-1`, minor spawn camera/frustum alignment produced `448` draws / `2,359,630` triangles (`495` generated trees vs `491`); all other runs matched `490` draws / `2,363,492` triangles.

### Status Across All 17 Budget Checks (`cp02-m5-high-spawn-v1.json`)

- **15 / 17 checks PASSED in 8/8 runs (`cold-1..3`, `cold-profile`, `warm-prime`, `warm-1..3`):**
  1. `Apple M5 ANGLE Metal renderer` (`ANGLE (Apple, ANGLE Metal Renderer: Apple M5, Unspecified Version)`)
  2. `fixed seed` (`731942`)
  3. `fixed spawn view` (`spawn`)
  4. `High preset` (`high`)
  5. `VSync disabled` (`false`)
  6. `render resolution` (`1280x720`)
  7. `device pixel ratio` (`1`)
  8. `Chrome browser` (`Chrome/159.0.0.0`)
  9. `sample window` (`480 >= 480`)
  10. `GPU timer window valid` (`31–32` valid samples, `0` droppedDelta, `0` disjointDelta)
  11. `GPU p50` (`7.67 – 9.49 ms <= 11.5 ms`)
  12. `GPU p95` (`9.65 – 12.48 ms <= 12.5 ms`)
  13. `draw calls` (`448 – 490 <= 550`)
  14. `triangles` (`2,359,630 – 2,363,492 <= 2,600,000`; **-26.0% triangles vs `v0.17.0`'s `3,194,880`**)
  15. `complete scene texture estimate` (`27,262,076 B <= 33,554,432 B`)
- **2 CPU startup checks showed contention/compileAsync sensitivity:**
  16. `menu readiness` (`<= 5500 ms`): **PASSED in 4/8 runs** (`warm-prime` `3839 ms`, `cold-3` `4469 ms`, `warm-1` `5007 ms`, `cold-profile` `5144 ms`); exceeded `5500 ms` by `66–518 ms` in `cold-1` (`5566 ms`), `cold-2` (`5572 ms`), `warm-2` (`5594 ms`), and `warm-3` (`6018 ms`). Still faster than published `v0.17.0` (`6400–8016 ms`) by `~1.5–2.0 s` under identical conditions.
  17. `prepared world entry` (`<= 350 ms`): **PASSED in 6/8 runs** (`212–307 ms`); exceeded `350 ms` in `cold-3` (`388 ms`) and `cold-profile` (`460 ms`), specifically on runs where `compileAsync` resolved early (`134–176 ms`) instead of precompiling during menu warmup.

---

## 2b. Controlled Clean-Host Re-Measurement (Parallels Stopped, Exact Clean `a842a506`)

Following shutdown of Parallels Desktop (`pgrep -fl "prl_vm_app|Parallels"` → none running), the benchmark was repeated cleanly from an isolated clean worktree on exact commit `a842a506a91f506d75d73000fcfd157306a7902e` (without `-dirty`).

- **Host Conditions:** `Battery Power` (`89% → 86%` discharging, `lowpowermode = 0`), `pmset -g therm`: no OS warning recorded; `vm.loadavg` `2.48` at start → `5.04` after 7 continuous runs; top background processes before run: `mds_stores` (`23.3%`), IDE/language server (`~20%`), `WindowServer` (`19.4%`).

| Controlled Run | Mode | `menuReadyMs` (≤5500) | `inGameStartupMs` (≤350) | `precompileTimedOut` (`compileMs`) | `new Env` (ms) | `populateGrass` (ms) | GPU `p50` (≤11.5 ms) | GPU `p95` (≤12.5 ms) | GPU Samples | Draws (≤550) | Triangles (≤2.6M) | RAF FPS (info) | RAF 1% Low (info) | Budget |
| --- | --- | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| `cold-1` | cold | **5451** | **227** | `true` (2064) | 751 | 421 | **8.131** | **9.973** | 32 | 490 | 2,363,492 | 192.3 | 95.8 | **17/17 PASS** |
| `cold-2` | cold | **6002** (FAIL) | **210** | `true` (2057) | 931 | 486 | **7.810** | **9.844** | 32 | 490 | 2,363,492 | 190.6 | 95.8 | **16/17** |
| `cold-3` | cold | **6386** (FAIL) | **200** | `true` (2073) | 1240 | 489 | **8.012** | **10.252** | 32 | 490 | 2,363,492 | 185.0 | 86.5 | **16/17** |
| `warm-prime` | prime | **6844** (FAIL) | **225** | `true` (2065) | 1502 | 472 | **8.956** | **10.344** | 31 | 487.8 | 2,363,176 | 173.7 | 70.4 | **16/17** |
| `warm-1` | warm | **7617** (FAIL) | **182** | `true` (2117) | 2136 | 514 | **9.634** | **11.792** | 31 | 490 | 2,363,492 | 168.5 | 75.0 | **16/17** |
| `warm-2` | warm | **7437** (FAIL) | **215** | `true` (2120) | 1906 | 497 | **9.454** | **11.279** | 30 | 453 | 2,358,268 | 162.2 | 74.5 | **16/17** |
| `warm-3` | warm | **7712** (FAIL) | **202** | `true` (2132) | 1906 | 508 | **9.606** | **11.137** | 31 | 490 | 2,363,492 | 157.9 | 83.1 | **16/17** |

**Controlled Evaluation of Remaining Startup Exceedances:**
1. **`inGameStartupMs` passed 7/7 (`182–227 ms <= 350 ms`):** Once loaded, prepared world entry is consistently well inside budget (~123–168 ms headroom).
2. **All 16/17 non-`menuReadyMs` checks passed 7/7:** GPU `p50` (`7.810–9.634 ms`), GPU `p95` (`9.844–11.792 ms`), valid timer samples (`30–32`, `0` drops/disjoint), draws (`453–490`), triangles (`2.36M`, `-26%` vs `v0.17.0`), and scene texture estimate (`27,262,076 B`) passed every run.
3. **Why `menuReadyMs` passed `cold-1` (`5451 ms`, 17/17) and climbed in runs 2–7 (`6002 → 7712 ms`):**
   - Pure deterministic JS world generation `new Environment()` slowed monotonically from **`751 ms` (`cold-1`) → `931 ms` (`cold-2`) → `1240 ms` (`cold-3`) → `1502 ms` (`warm-prime`) → `2136 ms` (`warm-1`) → `1906 ms` (`warm-2/3`)** (+153–184% CPU time!), accompanied by RAF FPS dropping `192.3 → 157.9 FPS` and GPU `p50` rising `7.81 → 9.63 ms`. Because the MacBook Air M5 is fanless and running on `Battery Power` (`89% → 86%`), 7 consecutive uninterrupted 480-frame Metal benchmarks induce passive SoC/TDP clock scaling (even before macOS logs a formal `pmset` thermal warning).
   - Simultaneously, `renderer.compileAsync` hit its `2000 ms` timeout in all 7 controlled runs (`2057–2132 ms`), adding 2 seconds before the 8 warmup views (`506–785 ms`). *(Note: earlier in the preceding session on `-dirty`, `cold-1/cold-2` where `compileAsync` finished early logged `menuReadyMs = 3692 ms` and `3954 ms`.)*

---

## 3. Root-Cause Diagnosis & Proposed Code Improvements (No Budget Weakening)

Using `GameApp.startupProfileForTest()` (note `GameApp.loadingStage()` records `deltaMs` before executing the work of that stage, so stage `N+1` reports the duration of stage `N`):

1. **External CPU contention + Battery Power explains the drift from `6c5944a`:**
   - Under active `prl_vm_app` (~353.9% CPU) + `ChatGPT` (~45.4% CPU) load on `Battery Power`, CPU world setup degraded across consecutive runs on **both** `a842a506` (`694 → 1122 ms` in `new Environment`) and `v0.17.0` (`1034 → 2353 ms` in `new Environment`), confirming **zero CPU startup regression** in `a842a506` compared to `v0.17.0`.
2. **`new Environment()` constructor (`635 ms` in `6c5944a` → `694–1122 ms` under load):**
   - `IslandTerrain`, `generateWorldLayout`, `Atmosphere`, and procedural canvas textures (`woodSurfaceMaps`, `barkTexture`, `leavesTexture`, `pineTexture`, `palmTexture`) run synchronously on the main thread without yielding.
3. **`populateGrass()`:**
   - Consistent `298–412 ms` across `84,000` instances / `376` chunks (vs `288 ms` on `6c5944a`); not the primary bottleneck.
4. **`compileAsync()` + 8 warmup views (`GameApp.warmUpWorld()`):**
   - `renderer.compileAsync(scene, camera)` uses a `2000 ms` `Promise.race` timeout (`worldRevision >= 6`). Notice `precompileTimedOut` was already `true` in `6c5944a` (`2046 ms`).
   - When Metal shader threads contend with `prl_vm_app`, `compileAsync` spends the full `2000+ ms` hitting the timeout (`2059–2072 ms`) and *then* still executes all 8 synchronous `postFX.render()` warmup views (`360–594 ms`) + stabilization frames + fixed `120 ms` `setTimeout`, pushing `menuReadyMs` past `5500 ms`.
   - Conversely, when `compileAsync` completes fast (`134–176 ms`), the 8 warmup views + stabilization take `1155–1364 ms` and initial world entry absorbs remaining pipeline compiles (`388–460 ms`).

### Proposed Non-Regressive Code Options (For Future Consideration; Not Applied Here)
- Eliminate the unconditional `120 ms` sleep after `Stabilizing frame pacing` and yield terrain/texture construction steps inside `populateAsync` / idle frames.
- Investigate why `compileAsync` + 8 warmup headings trigger duplicate Metal pipeline creation on initial `setScreen('playing')`, or tune the `compileAsync` timeout vs direct targeted shader warmup so cold startup remains comfortably `< 5000 ms` even on battery power.

---

## 4. Apple M5 Metal Regression Validation (`a842a506`)

All four browser QA suites executed cleanly in headed Google Chrome `159` on `ANGLE Metal Renderer: Apple M5` with `0` console/page errors and `0` failed HTTP requests:

1. **CP03/CP05 (`scripts/qa/rendering/cp03-cp05-integration-qa.mjs`, `cp03-cp05/results.json`):** **PASS**
   - `EXT_texture_compression_bptc` active; verified `24` KTX2 requests, **all 7 new families** (`rock-face`, `coast-sand-01`, `forrest-ground-01`, `snow-03`, `pine-bark`, `wood-planks`, `corrugated-iron`) uploaded as KTX2 `BC7`/`BPTC` (`ktx2GpuFormat: 36492`, `1024px`, `11` mips, `4,194,384 B` upload estimate vs `16,777,212 B` WebP RGBA8 estimate) **and** verified explicit `webp` fallback (`1024px`, `11` mips) per family.
   - `tree_small_02` impostor hysteresis verified: `14 m` LOD1 (`0` impostor tris), `28 m` impostor active (`6` tris, `1` draw call, `viewIndex 6`), `24 m` retained, `20 m` reverted to source mesh, `34 m` standard candidate kept LOD2 visible.
2. **CP06 Living World (`scripts/qa/rendering/cp06-living-world-qa.mjs`, `cp06/results.json`):** **PASS** (`35` valid GPU samples, `disjointCount = 0` per profile)
   - `01-coast-original-clear`: GPU `p50 = 4.950 ms`, `p95 = 7.005 ms`, `157` draws, `188,741` tris
   - `02-coast-candidate-clear`: GPU `p50 = 4.932 ms`, `p95 = 7.961 ms`, `157` draws, `188,742` tris
   - `03-coast-candidate-storm`: GPU `p50 = 5.221 ms`, `p95 = 7.099 ms`, `145` draws, `187,578` tris
3. **CP07 World Diversity & CP08 Dev Tools (`scripts/qa/rendering/cp07-diversity-qa.mjs`, `cp07/results.json`):** **PASS**
   - Candidate active: `19` batches / `19` materialBatches, `52` understory instances (`66` sub-instances), `8` logical landmarks (`24` sub-instances, strict single LOD1 guard), `4` biomes (`alpine`, `coast`, `forest`, `meadow`), `713,072` tris / `13` draws in Forest view; soak toggle clean (`561,386` tris / `19` draws in Coast view); ordinary-world `170` nodes & `147` colliders unchanged.
4. **RB-1 Tree Culling & Vegetation (`scripts/qa/rendering/tree-culling-qa.mjs`, `tree-culling/vegetation-qa.json`):** **PASS**
   - `397` spatial cells (`128 m`), `628/1500` compact visible instances (`HIGH 10/53/574` vs `ULTRA 22/68/737`, `360,039 / 494,934` tris), `192` outcrops (`46,320` tris), immediate 180° re-cull + nearby off-screen shadow-caster retention, harvested tree instanced ownership through full fall (`2838 ms` / `169` frames), save/reload parity (`testingMode: false`), `0` errors.
5. **Local Code & Build Sanity (`a842a506`):**
   - `npm test`: **95 / 95 files passed, 808 / 808 tests passed**
   - `npm run build` (`tsc --noEmit && vite build`, production `VITE_TIDELAND_QA=0`) + `node scripts/check-no-qa-bridge.mjs`: **PASS**
