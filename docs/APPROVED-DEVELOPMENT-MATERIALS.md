# Approved Development Island material prototype

The original pilot contains two owner-approved CC0 materials. CP30 adds five owner-selected CC0 rock surfaces and CP31 adds three selected CC0 soil surfaces as candidates on the isolated Development Island. On 12 December the shared pipeline added thirty-seven further exact selected IDs across rock, terrain, coast, grass, snow, bark, wood, masonry and metal. Forty-seven total material IDs can now be sampled on the island. No candidate is assigned to the normal generated world.

## 12 December — two additional selected rock/terrain candidates

Added the exact selected Poly Haven IDs `rock_ground` and `aerial_rocks_02` to the same source manifest, converter, WebP cache and Development Island A/B controls. The official files API identified CC0 source assets by their selected IDs; the 1K JPG diffuse, OpenGL `nor_gl`, and scalar roughness maps were downloaded individually and checked against provider byte counts and MD5 values. SHA-256 and exact source URLs are in [`approvedRockFamilySources.json`](../src/rendering/approvedRockFamilySources.json). `rock_ground` uses its provider 2 m tile scale on actual rock surfaces; `aerial_rocks_02` uses its 50 m source tile scale on the existing terrain patch. Both remain capped at 1024 px; the 512 px variant is a downsample, and no 2K map was fabricated. WebP output hashes and processing are in [`approved-rock-family.json`](../public/assets/development-island/materials/approved-rock-family.json).

The focused material browser QA accepts `TIDELAND_QA_MATERIALS=rock-ground,aerial-rocks-02` to validate only a requested family subset while retaining all assertions for each chosen material across Low/Medium/High/Ultra settings. Both candidates use the real shared preview/cache path and remain Development Island only. This import does not enable them in ordinary worlds.

## 12 December — selected rocky path and soil batch

Added exact selected Poly Haven IDs `rock_path`, `gravel_ground_01`, and `dirt_aerial_03` using the same source manifest, converter, material cache, wetness, and terrain-patch preview path. Official provider metadata/files APIs supplied CC0 asset IDs, source authors, file hashes, 1K JPG diffuse, OpenGL `nor_gl`, and scalar roughness. The three source maps per asset were checked against provider byte counts and MD5, then SHA-256 recorded. Provider physical widths are 2 m, 3 m, and 25 m. Each genuine 1K source produced 512 and 1024 WebP outputs; no map was upscaled. AO/ARM files were not imported because current preview contract uses albedo, tangent-space normal and scalar roughness; the source catalog records their existence.

The shared manifest verifier now checks 36 soil variants across six soil IDs. The UI lists each exact ID and runtime tiles respect its physical width. The ordinary-world renderer remains unchanged.

## 12 December — selected coast sand batch

Added exact selected Poly Haven IDs `sand_01`, `coast_sand_01`, and `aerial_beach_01`. Official provider 1K JPG diffuse, OpenGL normal and scalar roughness sources passed byte-count/MD5 checks, with provider file-group hash, author, source SHA-256 and exact URLs in [`approvedCoastFamilySources.json`](../src/rendering/approvedCoastFamilySources.json). Physical tile widths are 1.5 m, 15 m, and 30 m. Each genuine 1K source produced 512/1024 WebP maps without upscaling. Output provenance is in [`approved-coast-family.json`](../public/assets/development-island/materials/approved-coast-family.json). They share the existing terrain-surface candidate preview, wetness, async cache and reset path; ordinary world remains unchanged.

## 12 December — masonry and industrial metal batch

Added the exact selected Poly Haven CC0 IDs `concrete`, `concrete_floor`, `damaged_concrete_floor`, `brick_wall_09`, `stone_brick_wall_001`, `corrugated_iron`, `rusty_metal_sheet`, `rusty_corrugated_iron`, `blue_metal_plate`, `rust_coarse_01`, and `green_metal_rust`. The reusable intake retrieved the provider's 1K JPG diffuse, OpenGL normal, and scalar roughness maps and checked source bytes and MD5 before calculating SHA-256. Physical source dimensions, authors, file-group hashes and map provenance are in `approvedMasonryFamilySources.json` and `approvedMetalFamilySources.json`; outputs are 512/1024 WebP with no upscaling.

Construction material profiles now select a wood, stone, or metal slot in the common `StructureRenderer` candidate path. The isolated island adds one stone and one metal wall beside the original four wood fixtures. Geometry, collision boxes, construction IDs outside the test fixture, and ordinary-world materials are unchanged. The focused browser run is `TIDELAND_QA_MATERIALS=concrete,concrete-floor,damaged-concrete-floor,brick-wall-09,stone-brick-wall-001,corrugated-iron,rusty-metal-sheet,rusty-corrugated-iron,blue-metal-plate,rust-coarse-01,green-metal-rust npm run test:development-island`.

## Sources and license

- [Poly Haven rock_01](https://polyhaven.com/a/rock_01), source author Rob Tuytel, [Poly Haven license](https://polyhaven.com/license) (CC0). Downloaded the 2K JPG Diffuse, Normal GL, and Rough maps only.
- [ambientCG Ground085](https://ambientcg.com/view?id=Ground085), [ambientCG license](https://docs.ambientcg.com/license/) (CC0 1.0). Selected the 2K JPG Color, NormalGL, and Roughness maps. AO, displacement, and authoring/project files are not retained or used.

Each source map is 2048 × 2048. Source filenames, byte counts, SHA-256 values, and all variant hashes are in [`manifest.json`](../public/assets/development-island/materials/manifest.json). The source maps are intentionally not shipped; the manifest records their identities so they can be independently re-downloaded and verified.

## Processing and runtime behavior

`scripts/prepare-development-island-textures.mjs` produces 512, 1024, and 2048 pixel WebP variants from the approved 2K source maps using Sharp/Lanczos3. It does not upscale. Albedo and roughness are encoded as WebP quality 92; normal maps use lossless WebP after vector renormalization at every output pixel. The renderer treats albedo as sRGB and normal/roughness as linear data. Three.js generates mipmaps and applies supported anisotropic filtering. The runtime resolver requests the selected file directly, caches maps while referenced, and disposes them after the candidate is switched off.

Compressed asset payload by material and resolution:

| Material | 512 px (3 maps) | 1024 px (3 maps) | 2048 px (3 maps) |
| --- | ---: | ---: | ---: |
| rock_01 | 528,392 B | 2,479,974 B | 10,032,778 B |
| Ground085 | 778,326 B | 3,390,564 B | 13,452,886 B |

The approximate decoded GPU allocation is `width × height × 4 bytes × 4/3 mip overhead × 3 maps`; it is a budget estimate, not a driver-reported allocation. At 2048 px that is about 64 MiB for one three-map material. `renderer.info.memory.textures` reports texture count and does not report GPU bytes.

Ultra retains its 16× filter preset, while the first approved prototype caps texture maps at 2048 px because that is the largest approved source. Texture quality and render scale are independent. Hardware anisotropy is clamped to the device's reported maximum.

## Test fixtures

The Development Island Hub contains paired original and candidate sample meshes. Each A/B comparison uses the same fixture geometry, camera, time of day, weather, lighting, render scale, and fixed 2× filtering for the texture-resolution matrix; only the selected material/variant changes. Test meshes have no colliders and do not change gameplay geometry. Candidate map errors restore the original preview. All candidate controls and maps are isolated to the temporary Testing Mode session.

## Browser QA capture record — 2026-12-07

Headed Chrome 158 reported `ANGLE (Apple, ANGLE Metal Renderer: Apple M5, Unspecified Version)`, vendor `Google Inc. (Apple)`, 1920 × 1080 viewport, DPR 1, maximum anisotropy 16. The Development Island QA passed all four preset mappings and the 16 material/resolution A/B combinations, verified only the selected three map URLs were requested, confirmed each decoded image dimension, and observed resource release after returning to Original. The expected failed-albedo case restored Original without retaining partial candidate textures. Save/settings immutability, reset/reload exit, and zero unexpected browser errors also passed.

Screenshot and telemetry artifacts for the original CP26 sample-only review are under the ignored local directory `test-results/development-island/`. That earlier run recorded RAF timing from its small fixture only; those values are historical and not GPU or full-world measurements. CP27 uses a separately generated screenshot directory documented below.

To regenerate variants, download only the named maps into `/tmp/tideland-approved-assets/rock_01/` and `/tmp/tideland-approved-assets/Ground085/selected/` as `albedo.jpg`, `normal.jpg`, and `roughness.jpg`, then run:

```sh
npm run prepare:development-materials
```

The prototype accepts texture quality up to 2048 px; 4096 px is not offered until a separately approved 4K source is available.

## Focused CP26 technical review — 2026-12-07

The runtime material URL now uses Vite's `BASE_URL` (`./` in this project), so it resolves below both `/Tideland/` and an archive path such as `/versions/v0.15.0/`. A unit regression resolves both nested paths. Texture cache identity includes the effective anisotropy because sampler state lives on the Three.js texture object; equal profiles share maps, while different filtering profiles cannot mutate each other. Filtering is applied to each current scene even when the numeric setting did not change between world loads. CI #199 exposed that the telemetry panel could be hit-tested behind the WebGL canvas in headless Chromium. CI #200 then showed a 60-second initialization assertion was too short after fixing the click route; the UI now has a higher stacking layer and QA uses a normal pointer click plus a bounded 360-second island initialization wait.

The source roughness records were rechecked against the downloaded source files. `rock_01_rough_2k.jpg` is 1,772,336 bytes with SHA-256 `fad2e7353b9af032a36d394d33b23154ec7bce3371f9e9436cf318c5f863d64d`; `Ground085_2K-JPG_Roughness.jpg` is 3,238,961 bytes with SHA-256 `b5f26a034808796329eb1ee7419d6d267e48a0f960a37409999fea55efbbf075`. The manifest had incorrectly repeated the rock hash for Ground085; it is corrected, and a regression prevents identical source roughness records.

Headed Development Island QA on Chrome 158 / Apple M5 ANGLE Metal passed all 16 material/resolution comparisons and asynchronous switch/reset/fallback checks. CP26's actual paired gameplay captures were in the local, ignored QA output `test-results/development-island/material-ab-comparison.png`; they are superseded by CP27's updated real-surface captures. Measured values are browser animation-frame timing from a small fixture only, not GPU timing or full-world performance.

The two approved candidates remain confined to Development Island. After owner visual approval, the next bounded evaluation is to review their scale, normal response, wet response and material appearance across existing island geometry before deciding whether either is ready for broader integration. Production world materials remain unchanged.

## CP27 — real Development Island surfaces and visual review

The Candidate control now updates 46 existing UV-bearing island rock/cliff/pebble/resource meshes for `rock_01`, or a feathered 16 × 16 m patch over existing island terrain for `Ground085`. The latter samples the deterministic fixture height at (-46, -58), uses two world metres per UV repeat and sits slightly above the original surface to avoid z-fighting. Both candidates use the shared cache/material path, selected direct-resolution maps and existing weather response. Geometry, collision and ordinary-world materials are unchanged.

The production-build headed browser run on 2026-12-07 passed the 639 unit tests separately, the full Development Island QA, and screenshot inspection. It captured 39 1920 × 1080 game screenshots plus a labeled contact sheet, capture manifest and material-performance JSON in `test-results/development-island-owner-review/`; the `development-island` workflow uploads the same PNG/JSON set as `tideland-development-island-visual-review-world`. The Mac runner reported Chrome 158 / `ANGLE Metal Renderer: Apple M5`, viewport 1920 × 1080, DPR 1 and maximum anisotropy 16. Pointer Lock acquisition was skipped locally because headed Chrome returned `WrongDocumentError`; CI keeps this a required check. RAF readings from the small fixture are diagnostics only and are not GPU timing or full-world performance claims.

## CP30 — five additional selected rock surface candidates

The owner-selected Poly Haven IDs `rock_boulder_dry`, `rock_face`, `mossy_rock`, `seaside_rock`, and `rock_boulder_cracked` are now available on the Development Island's same Original/Candidate controls and shared material cache. The existing original procedural rock material remains available. Candidate textures replace materials on the island's real UV-mapped rock, cliff, pebble and resource-rock meshes; authored geometry, positions, collision proxies, resource IDs, normal-world rendering and save data are not changed.

Each source is the provider's 1K JPG diffuse, OpenGL `nor_gl`, and roughness map. Official API URLs, authors, provider file-group hash, physical tile width, byte size, MD5, SHA-256 and exact 1024 × 1024 source dimensions are in [`approvedRockFamilySources.json`](../src/rendering/approvedRockFamilySources.json). The generated manifest [`approved-rock-family.json`](../public/assets/development-island/materials/approved-rock-family.json) records every 512/1024 output hash and processing step. 512 is downsampled; 1024 retains the provider source dimensions; High/Ultra requests are capped to the actual 1024 source and displayed as 1024 px. Normal maps are downsampled and vector-renormalized before lossless WebP. No 2K map was fabricated or upscaled.

Tile repeat is derived from each Poly Haven physical tile width and the current 1.5 m reference test scale; `rock_01` and `Ground085` keep their earlier repeat values. Wet response comes from the existing shared surface response. Visual comparisons and all five-source QA are in the overnight evidence record at `outputs/overnight/2026-12-11/03-rock-materials/` outside Git. Owner visual acceptance remains pending; these new candidates are not production defaults.


## CP31 — selected soil materials

The three exact selected Poly Haven IDs `dirt`, `mud_forest` and `forest_floor` are applied to the existing feathered terrain patch, with unchanged terrain heights and colliders. Their official 1K diffuse, OpenGL +Y normal and roughness JPG maps were downloaded from provider URLs only; provider API MD5/byte counts and locally computed SHA-256 are verified. No AO, displacement or external asset outside the selection register was downloaded.

The variants are genuine 512 px downscales and original 1024 px sources; High and Ultra cap to 1024 px. Normal maps are downsampled and vector-renormalized to lossless WebP; albedo and roughness use WebP quality 92. Physical tile widths from Poly Haven metadata drive repeat at two world metres per UV unit. Complete source and output provenance is in [`approvedSoilFamilySources.json`](../src/rendering/approvedSoilFamilySources.json) and [`approved-soil-family.json`](../public/assets/development-island/materials/approved-soil-family.json).

Production-build headed Development Island QA on Chrome 158 / Apple M5 Metal passed the 10 material IDs × four requested quality levels, verified exact loaded dimensions and URLs, candidate texture upload/disposal, real terrain-patch targeting, matched camera/time/weather/preset A/B, save/settings isolation, reset, failed-load fallback and zero unexpected browser errors. It captured 111 images plus manifest/contact sheet under `../../outputs/overnight/2026-12-11/04-terrain-materials/material-qa/` relative to the repository. The capture identifies the browser build as the `15969ed…-dirty` worktree, containing the CP31 source changes later committed. Reported FPS is RAF timing, not GPU timing; the estimated texture allocation is not physical VRAM. All candidates remain Development Island only pending owner visual review.


## 12 December — selected grass/forest-ground batch

Added exact selected Poly Haven IDs `sparse_grass`, `withered_grass`, `grass_path_2`, `aerial_grass_rock`, and `forrest_ground_01`. Exact 1K JPG diffuse, OpenGL normal and scalar roughness sources passed provider byte-count/MD5 and decoded dimension checks. Physical widths (2 m, 2 m, 1 m, 15 m, 2 m) come from official provider metadata. Each genuine 1K set produces 512/1024 WebP variants; the shared processor normalizes vector maps and never upscales. Source/output hashes are in [`approvedGrassFamilySources.json`](../src/rendering/approvedGrassFamilySources.json) and [`approved-grass-family.json`](../public/assets/development-island/materials/approved-grass-family.json). Candidates currently use the existing conforming terrain patch path for controlled A/B; procedural vegetation placement/models are unchanged.


## 12 December — selected snow surfaces

Added exact selected Poly Haven IDs `snow_02`, `snow_03`, and `snow_field_aerial`, with native physical widths of 2 m, 2 m and 80 m. The 1K JPG diffuse, OpenGL normal and scalar roughness maps passed provider byte-count/MD5 and decoded dimension checks. Source SHA-256, file-group hash, author, URLs and widths are in [`approvedSnowFamilySources.json`](../src/rendering/approvedSnowFamilySources.json); 512/1024 WebP outputs are in [`approved-snow-family.json`](../public/assets/development-island/materials/approved-snow-family.json). Snow maps currently run through the shared terrain patch for isolated visual comparisons. No snow biome, terrain height or ordinary-world rendering was changed.

## 12 December — selected tree bark candidates

Added the exact selected Poly Haven CC0 IDs `pine_bark`, `knotted_pine_bark`, `jolcham_oak_bark_01`, and `tree_bark_03`. Official 1K diffuse, OpenGL normal and scalar roughness maps passed provider byte-count/MD5 checks; SHA-256, source dimensions, source URLs, authors and physical tile dimensions are recorded in [`approvedBarkFamilySources.json`](../src/rendering/approvedBarkFamilySources.json). They produce 512/1024 px WebP variants without upscaling. The Jolcham Oak maps are 1024 × 2048 and preserve that portrait aspect ratio (512 × 1024 / 1024 × 2048) instead of stretching. Candidate mode applies the same shared material to UV-bearing tree trunk instances on the Development Island; tree geometry, instance transforms and colliders stay unchanged. These remain review candidates, not ordinary-world materials.

## 12 December — selected construction wood candidates

Added the six exact selected Poly Haven CC0 IDs `wood_planks`, `raw_wooden_floor_01`, `wooden_rough_planks`, `rough_wood`, `medieval_wood`, and `worn_planks`. The reusable intake script checks each exact ID against the selection register, retrieves official provider metadata and 1K JPG diffuse/OpenGL normal/scalar roughness files, and verifies provider byte counts and MD5 before calculating SHA-256. Physical widths and source authors are recorded in [`approvedWoodFamilySources.json`](../src/rendering/approvedWoodFamilySources.json). All six sources are native 1024 × 1024 and generate 512/1024 WebP variants without upscaling. The candidate route changes only existing wood material slots in Development Island fixture structures; their geometry, snapping, IDs, colliders and ordinary-world materials remain unchanged. Output hashes are in [`approved-wood-family.json`](../public/assets/development-island/materials/approved-wood-family.json).
