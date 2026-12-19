# Independent Gemini Audit Handoff Package — Tideland v0.18.0 (`Living World`)

Date: `2026-12-16`
Branch: `dev/v0.18.0-living-world`
Base remote before session: `03f71e75a8a658ea5fa9f5b9b76a701a64838cf5`
P0 CI Recovery Push: `f4615b255510cc846310399621ddbb7efca08af4` (CI #354 `https://github.com/rsvora-bit/Tideland/actions/runs/49746351273`)

## 1. Safety & Scope Guarantees for Audit

1. **Ordinary World Scope & Isolation Guarantees:**
   - Default world terrain remains Original (`CP04` closed).
   - Default material encoding remains WebP (`prefer-ktx2` is explicit/Development Island opt-in).
   - `CP03` impostor (`candidate-tree-small-02-impostor`), `CP06` atmospheric/water candidates (`R4`/`R5` Beer-Lambert/swash/Mie scatter), and `CP07` `WorldDiversityLayer` all default to `'original'` / hidden unless explicitly enabled on Development Island or Temporary Test World.
   - Explicit minor Revision-6 ordinary-world visual/rendering changes in `v0.18.0`:
     - `src/rendering/environment.ts` + `src/rendering/vegetationSpatial.ts`: `128 m` spatial tree cell culling + per-instance authored LODs with immediate camera-pose recull (`RB-1`), 360° nearby shadow-caster keep ring, and exclusive falling-tree instance ownership.
     - `src/world/materials.ts`: shoreline `swashWet` coastal sand roughness sheen (`0.24`).
     - `src/survival/Weather.ts`: rain/storm splash opacity (`0.23 + storm * 0.12`).
   - Zero changes to `worldGeneration 1–5` / `worldRevision 1–6` seeds, terrain heights, resource nodes, Rapier colliders, or save serialization.
2. **Production Security Boundary:**
   - Verified `VITE_TIDELAND_QA=0` build excludes `window.__TIDELAND` via `scripts/check-no-qa-bridge.mjs`.
3. **Immutable Refs Preserved:**
   - `main` (`f1f2e4ea0bfdaebe1b18a6ddc2b148a9d3f02afe`), historical tags (`v0.7.7`–`v0.17.0`, `archive/branch/*`), and `package.json` version (`0.17.0`) were not modified.

## 2. Commit Chain & Audit Remediation Verified Locally

1. `589a924` / `f4615b2` *(pushed to `origin`)* — Tech Tree reload canvas-focus restoration (`GameApp.start()` -> `setScreen('playing', false)`) + browser lifecycle diagnostics (`50/50` hardware M5 Tech Tree assertions PASS in `99.6s`; `31/31` Interface20 assertions PASS).
2. `ec9ac40` — `FrameIntervalMonitor` preserves live stalls `> 1000 ms` and breaks intervals on `document.hidden`.
3. `5d4bc23` — Apple M5 High/spawn budget gate (`scripts/check-performance-budget.mjs`, `17/17` on baseline `6c5944a`; later MacBook-local `fc62de55...-dirty` report scored `16/17` due to `menuReadyMs: 7199 ms > 5500 ms` and is NOT clean `21d2663d` evidence), keeping decoded scene texture upload estimates (`~26.0 MiB`) separate from unmeasured physical GPU VRAM.
4. `b1b5890` — Recovered isolated `tree_small_02` LOD2 impostor baker (`1024×1024` 8-view albedo/normal/depth) and accessible mobile-tested distance preview (`26/22 m` hysteresis, `Enter`/`Space`, `aria-live`).
5. `4e4c971` — Practical Development Island integration of lit/fogged `TreeImpostorLayer` (`src/rendering/impostorBillboard.ts`, `tests/unit/rendering/impostor-billboard.test.ts`). Verified at `14 -> 28 -> 24 -> 20 m` hysteresis (`1 draw call / 6 tris` vs `31,911 × 3` LOD2) on M5 Metal.
6. `cd3f65f` — Hybrid KTX2 expansion across 7 approved families (`60` verified KTX2 variants total). Verified `1024 px` `11-mip` GPU transcode (`gpuFormat: 36492` = `COMPRESSED_RGBA_BPTC_UNORM_EXT` (`BC7`/`BPTC`), `~4.0 MiB` compressed upload estimate vs `~16.0 MiB` decoded RGBA8 WebP estimate — not a direct physical VRAM probe) and `1.5–2.1 MB` compressed files (`scripts/verify-development-materials.mjs`).
7. `ddb2323` — CP06 Living World upgrades: Beer-Lambert shallow absorption, shoreline-only swash surge, Mie low-sun scatter, Rev6 wet-sand roughness sheen (`roughness -> 0.24`), and storm splash opacity. Repeated matched 35-sample M5 Metal coast benchmarks (`1280×720`, High): Original Clear `4.31 / 4.48 ms p50` vs Candidate Clear `4.69 / 4.57 ms p50` (`+0.09..+0.39 ms` within frame variance; `157` draws) and Candidate Storm `4.90 / 4.65 ms p50` (`145` draws).
8. `9f76351` + audit remediation — CP07 Reversible World Diversity (`src/rendering/worldDiversity.ts`, `tests/unit/world/world-diversity.test.ts`) + CP08 UI status & Pointer Lock note:
   - Development Island scatter configures `172` logical flora placements (`42 celandine_01`, `28 shrub_01`, `24 shrub_02`, `22 searsia_lucida`, `56 grass_medium_01`) and `32` logical single-LOD landmarks (`LOD1`, no triple-LOD stacking), material-merged across `19` material sub-batches.
   - Added `64 m` spatial cell + frustum/distance culling (`WorldDiversityLayer.update`), safe ownership/disposal (`mergeCompatibleGeometries`, concurrency tokens), and bark LOD application across all generated tree LODs (`EX-4`).
   - `searsia_lucida` remains `71,538` triangles per logical plant (`22` plants × `71,538` = `1,573,836` tris across 3 material sub-batches before spatial culling); even after spatial culling reduces a Dev Island forest view to `713,072` tris / `13` draw calls (`52` flora / `8` landmarks), CP07 remains strictly disabled in ordinary worlds pending `searsia_lucida` LOD reduction to `<= 2k–4k` tris/shrub.

## 3. Owner Approval Gallery

- Location: `outputs/day-sprint/2026-12-16/owner-approval-gallery/index.html` *(MacBook-local ignored directory; NOT committed in Git — separate Windows RTX 5060 gallery generated under ignored `test-results/windows-rtx5060/owner-approval-gallery/index.html`)*
- MacBook gallery note: historically reported `46/46` local links valid on MacBook; not accessible from the Windows checkout.
- Covers: optimized vegetation (`tree_small_02`, `shrub_01`), understory previews, 61-material gallery, 7-family KTX2 check, Development Island lit impostor, R4/R5 coastal water + storm wetness, lighting profiles, and CP07 biome diversity.

## 4. Explicit Open Gates Required Before `v0.18.0` Tag/Release

1. **Owner Visual Approvals (Roman):** Approve or reject staged candidates in `owner-approval-gallery/index.html` (`CP03` geometry/impostor, `CP05` materials/KTX2, `CP06` foam/water/atmosphere/lighting, `CP07` biome diversity) before promoting any candidate into ordinary worlds.
2. **Interactive Manual Pointer Lock Check:** Confirm live mouse capture/unlock transitions interactively in a user-clicked browser session (Playwright/automation environments cannot validate browser Pointer Lock gestures where `WrongDocumentError` occurs).
3. **Final Full Release CI Run:** Triggered after all approved integrations land and `package.json` / `src/config/version.ts` metadata are updated; must pass all mandatory jobs including Archive Compatibility & Legacy v0.16 Parity (`DOCS/RELEASE-CHECKLIST.md` Sections A–E).
