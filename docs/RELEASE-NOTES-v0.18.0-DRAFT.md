# Tideland v0.18.0 — Living World (DRAFT Release Notes & Metadata Proposal)

> **STATUS: DRAFT / APPROVAL-GATED.** Do NOT bump `package.json` version (`0.17.0` currently), update `CHANGELOG`, modify `main` (`f1f2e4ea0bfdaebe1b18a6ddc2b148a9d3f02afe`), create release tags, or publish before Roman's explicit release authorization and green **Full Release QA** (including archive compatibility, legacy parity, Tech Tree, and interactive manual Pointer Lock verification).

## Highlights (v0.18.0 — Living World)

- **Tech Tree & UI Focus Recovery (`f4615b2`):** Restored keyboard canvas focus after loading or continuing a saved island via `GameApp.start()` routing through `setScreen('playing', false)`, plus browser lifecycle diagnostics in Tech Tree QA.
- **CP01 & CP02 CI/Performance Budgets (`5d4bc23`, `ec9ac40`):**
  - Scoped CI shard routing while preserving Full Release QA.
  - Enforced Apple M5 High/spawn provisional engineering budget (`npm run check:performance-budget`, 17/17 checks) with GPU `EXT_disjoint_timer_query_webgl2` window validation and separated decoded scene texture estimates (`27,262,076` B / `26.0 MiB`) from physical VRAM.
  - Preserved visible live stalls `> 1000 ms` in `FrameIntervalMonitor` while breaking interval sequences on tab suspension (`document.hidden`).
- **CP03 Vegetation Optimization & Distant Impostor Pilot (`b1b5890`, `4e4c971`, audit fix):**
  - Integrated `128 m` spatial cell culling and per-instance authored LOD transitions in ordinary Revision-6 worlds (`src/rendering/environment.ts`), with immediate camera-pose invalidation, a 360° nearby shadow-caster keep ring, and exclusive falling-tree instance ownership (`RB-1`), while preserving harvest, collider, and LOS parity plus isolated `tree_small_02` and `shrub_01` candidates.
  - Recovered 8-view padded billboard impostor baker & accessible preview (`26 m / 22 m` hysteresis) and integrated an isolated lit/fogged `TreeImpostorLayer` option on Development Island (`candidate-tree-small-02-impostor`, 1 draw call / 6 tris vs `31,911 × 3` source LOD2). Ordinary worlds do not enable candidate impostors until owner approval.
- **CP04 Terrain:** Closed on `original` terrain renderer default after repeated parity runs showed no consistent gain from tile splitting.
- **CP05 Materials & Hybrid KTX2 Expansion (`cd3f65f`):**
  - Kept all 61 Development Island material profiles isolated and WebP default/fallback intact, with candidate bark preview/override applied consistently across all generated-tree LOD meshes (`LOD0`–`LOD2`).
  - Expanded verified KTX2 sets from 18 (`rock-01`, `ground-085`) to **60 variants** across **7 additional material families** (`rock-face`, `coast-sand-01`, `forrest-ground-01`, `snow-03`, `pine-bark`, `wood-planks`, `corrugated-iron`) using hybrid **ETC1S** (`albedo`, `roughness`) + **UASTC** (`normal`), reducing per-family transfer size from `17–18 MB` to `1.5–2.1 MB` and compressed GPU texture upload estimate from `16.0 MiB` (decoded RGBA8 WebP estimate) to `4.0 MiB` (`COMPRESSED_RGBA_BPTC_UNORM_EXT` (`BC7`/`BPTC`), OpenGL enum `36492` on Apple M5; separate from unmeasured physical VRAM).
- **CP06 Living World (`ddb2323`):**
  - Kept shoreline-gated coastal foam texture sampling (`d69cff1`) with zero off-shoreline foam samples.
  - Added Beer-Lambert shallow-water depth absorption, animated coastal swash surge within the foam band, and forward Mie low-sun scatter halo under explicit `atmosphereCandidate`/`waterCandidate` preview flags, plus Revision-6 shoreline/storm damp sand sheen (`roughness → 0.24`) and storm splash opacity adjustments in ordinary Revision-6 worlds.
  - Matched 35-sample M5 Metal coast measurements (`1280×720`, High): Original Clear `4.31 / 4.48 ms p50` vs Candidate Clear `4.69 / 4.57 ms p50` (visually upgraded coastal water & scatter at ~`+0.09..+0.39 ms`, within frame variance; `157` draw calls).
- **CP07 Reversible World Diversity & CP08 Dev Tools (`9f76351`, audit fix):**
  - Added reversible `WorldDiversityLayer` across forest, meadow, coast, and alpine biomes (`172` logical flora placements across 5 species + `32` logical single-LOD landmarks at `LOD1` across 4 rock/driftwood types, grouped into `19` material sub-batches with `64 m` spatial cell/frustum/distance culling) and zero changes to seeds, resource nodes, Rapier colliders, or saves. Remains disabled in ordinary worlds while `searsia_lucida` (`71,538` tris/plant) awaits future asset decimation (`<= 2k–4k` tris/shrub).
  - Added Look-Dev (`F4`) live accessibility/status announcements and explicit interactive Pointer Lock verification guidance; production build (`VITE_TIDELAND_QA=0`) continues excluding `window.__TIDELAND`.

## Save & World Compatibility

- All existing player save slots and historical worlds (`worldGeneration 1–5`, `worldRevision 1–6`, release archives `v0.7.7`–`v0.17.0`) remain schema-compatible and unmodified.
- No candidate asset (`CP03`, `CP05`, `CP06`, `CP07`) is promoted into default ordinary worlds without Roman's explicit sign-off.

## Proposed Metadata Update (Apply ONLY on explicit release authorization)

- `package.json`: `"version": "0.17.0"` -> `"0.18.0"`
- `src/config/version.ts`: `GAME_VERSION = '0.18.0'`, update `GAME_BUILD`, `GAME_RELEASE_DATE`, and `CHANGELOG`
- Tag: `v0.18.0` annotated tag on verified `main` merge commit after Full Release QA green pass.
