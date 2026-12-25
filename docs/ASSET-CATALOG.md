# World Overhaul — candidate asset catalog

Updated 12 December 2026 from the selected-asset register and generated provenance manifests. There are 62 source-backed family materials plus the two original pilots, 61 runtime material profiles, and nine selected vegetation model candidates plus six static-prop candidates. They use shared caches and reversible Development Island or null-slot Test World previews. Material/model candidates are not approved for ordinary-world promotion by this inventory; the production baseline stays unchanged.

| Category | Candidates to collect | Status |
| --- | --- | --- |
| Terrain | Soil, mud, grass, sand, forest ground, snow and ice | Registered source-backed candidates use physical-scale masks and reversible biome-pair previews on actual terrain; original terrain geometry and collision remain intact |
| Stone | Rock, cliffs, boulders, moss | Selected rock materials share the cache and apply to real island rock geometry; CP28 geometry and collider compatibility is separately verified |
| Vegetation | Ferns, shrubs, grass, flowers and trees | Nine selected models have island-only LOD candidates, including the source-verified `fir_tree_01`; cutout coverage, wind, wetness, instancing and LOD checks use the existing vegetation path |
| Built surfaces | Wood, masonry, metal, fabric, plastic and equipment | Registered material candidates cover existing construction/equipment slots in an isolated Test World; normal-world materials remain original |
| Coast / atmosphere | Shoreline and secondary foam masks, wet surfaces, lighting profiles | Foam001/Foam003 use the existing water shader as Development Island-only masks; candidate rendering profiles remain reversible |
| Props | Selected barrels, crates, jerrycan and bounded sand-rock model | Six selected static candidates are hidden by default and preview on the Development Island; no gameplay IDs or colliders are added |

Each real candidate is tracked with its provider, exact asset ID, source URL, author, license evidence, map/model hashes, source/output sizes, target scale, LODs, intended preview and approval status. Never present placeholder IDs as real provider IDs. See the [selection register](asset-selection-v0.17.json) and [material/model inventory](MATERIAL-MODEL-INVENTORY.md).

## Candidate workflow

Status per family: selected → license/source verified → isolated candidate → owner visual review → full-world integration proposal → approved rollout or rejected/fallback. Keep exact provider IDs, verified file hashes, map-channel convention, physical or explicitly approved design scale, source/output sizes, graphics preset variants, model LOD/triangle/alpha/collider requirements and local performance estimates. Refer to [Development Island](DEVELOPMENT-ISLAND.md) and the [delivery plan](V0.17.0-OVERHAUL-PLAN.md). No candidate is promoted before owner approval.

## Selected rock, soil, coast and grass surfaces

Provider previews are available at the linked asset pages. Source resolutions are provider maxima, not game targets. Exact runtime file sizes/hashes and channel conversion are recorded for the selected pilot; other candidates are only shortlist references.

| Provider / exact ID | Author / source credit | Material and intended use | Source max | Available channels (page evidence) |
| --- | --- | --- | --- | --- |
| [Poly Haven / rock_01](https://polyhaven.com/a/rock_01) | Rob Tuytel | Grey weathered solid rock; boulder/rock face pilot, 1.5 m source width | 8K | Diffuse, Normal GL, Rough, AO |
| [Poly Haven / rock_surface](https://polyhaven.com/a/rock_surface) | Amal Kumar | Brown coarse eroded rock; alternative boulder surface, 2 m | 16K | Diffuse, Normal GL, Rough, AO |
| [Poly Haven / rock_ground](https://polyhaven.com/a/rock_ground) | Rob Tuytel | Broken gravel/stone for boulder geometry, 2 m | 8K | Diffuse, Normal GL, Rough, AO |
| [Poly Haven / aerial_rocks_02](https://polyhaven.com/a/aerial_rocks_02) | Rob Tuytel | Large-scale rocky aerial terrain patch, 50 m | 8K | Diffuse, Normal GL, Rough |
| [Poly Haven / rock_path](https://polyhaven.com/a/rock_path) | Amal Kumar | Rocky path with compacted dirt and leaves, 2 m | 16K | Diffuse, Normal GL, Rough, AO, ARM |
| [Poly Haven / gravel_ground_01](https://polyhaven.com/a/gravel_ground_01) | Rob Tuytel | Compacted gravel and sandy soil, 3 m | 8K | Diffuse, Normal GL, Rough, AO, ARM |
| [Poly Haven / dirt_aerial_03](https://polyhaven.com/a/dirt_aerial_03) | Rob Tuytel | Broad aerial dirt terrain, 25 m | 8K | Diffuse, Normal GL, Rough, AO, ARM |
| [Poly Haven / sand_01](https://polyhaven.com/a/sand_01) | Rob Tuytel | Fine coastal sand, 1.5 m | 8K | Diffuse, Normal GL, Rough |
| [Poly Haven / coast_sand_01](https://polyhaven.com/a/coast_sand_01) | Rob Tuytel | Broad coastal sand surface, 15 m | 8K | Diffuse, Normal GL, Rough |
| [Poly Haven / aerial_beach_01](https://polyhaven.com/a/aerial_beach_01) | Rob Tuytel | Broad aerial beach surface, 30 m | 8K | Diffuse, Normal GL, Rough |
| [Poly Haven / sparse_grass](https://polyhaven.com/a/sparse_grass) | Amal Kumar | Sparse grass with visible soil, 2 m | 8K | Diffuse, Normal GL, Rough |
| [Poly Haven / withered_grass](https://polyhaven.com/a/withered_grass) | Charlotte Baglioni | Dry/withered grass ground, 2 m | 8K | Diffuse, Normal GL, Rough |
| [Poly Haven / grass_path_2](https://polyhaven.com/a/grass_path_2) | Rob Tuytel | Short grass/path ground, 1 m | 4K | Diffuse, Normal GL, Rough |
| [Poly Haven / aerial_grass_rock](https://polyhaven.com/a/aerial_grass_rock) | Rob Tuytel | Large-scale grass/rock terrain blend, 15 m | 8K | Diffuse, Normal GL, Rough |
| [Poly Haven / forrest_ground_01](https://polyhaven.com/a/forrest_ground_01) | Rob Tuytel | Forest ground surface, 2 m | 8K | Diffuse, Normal GL, Rough |
| [Poly Haven / snow_02](https://polyhaven.com/a/snow_02) | Rob Tuytel | Snow surface, 2 m | 8K | Diffuse, Normal GL, Rough |
| [Poly Haven / snow_03](https://polyhaven.com/a/snow_03) | Rob Tuytel | Alternate snow surface, 2 m | 8K | Diffuse, Normal GL, Rough |
| [Poly Haven / snow_field_aerial](https://polyhaven.com/a/snow_field_aerial) | Rob Tuytel | Broad aerial snow field, 80 m | 8K | Diffuse, Normal GL, Rough |
| [Poly Haven / rock_ground_02](https://polyhaven.com/a/rock_ground_02) | Rob Tuytel | Rocky soil with small moss patches; coastal transition, 3 m | 8K | Diffuse, Normal GL, Rough, AO |
| [Poly Haven / dirt](https://polyhaven.com/a/dirt) | Charlotte Baglioni | Compact dusty soil with gravel; bare soil pilot, 2 m | 8K | Diffuse, Normal GL, Rough, AO |
| [ambientCG / Ground085](https://ambientcg.com/view?id=Ground085) | ambientCG (individual author not shown) | Brown rocky forest soil; alternative ground | 8K | PBR archive; exact channel list verify before import |
| [ambientCG / Ground024](https://ambientcg.com/view?id=Ground024) | ambientCG (individual author not shown) | Mossy muddy forest floor; wet ground transition | 8K | PBR archive; exact channel list verify before import |

License evidence: [Poly Haven CC0](https://polyhaven.com/license) and [ambientCG CC0](https://docs.ambientcg.com/license/). Source credit retained even where attribution is not required. Do not copy website-only renders/logos into repository; use source-page links for preview. Both ambientCG candidates list full 1K JPG packages around 10 MB, 2K packages 35/33 MB respectively; these are source ZIPs, not optimized runtime transfer sizes. Poly Haven pages provide individual channel downloads. For game runtime use only needed maps and selected variants (see [graphics specification](GRAPHICS-SETTINGS-3.md)).

Owner selection (2026-12-07): Poly Haven `rock_01` and ambientCG `Ground085`, approved only for the first Development Island pilot. All other candidates remain unapproved. See [selection register](ASSET-SELECTION.md) for scope and pending evidence.

## Selected pilot implementation status — 2026-12-07

The first prototype used owner-selected `rock_01` and `Ground085`. CP30 adds the owner-selected `rock_boulder_dry`, `rock_face`, `mossy_rock`, `seaside_rock`, and `rock_boulder_cracked` as opt-in rock-surface candidates on the Development Island. Their source/output provenance and 512/1024 variants are recorded in [`approvedRockFamilySources.json`](../src/rendering/approvedRockFamilySources.json) and [`approved-rock-family.json`](../public/assets/development-island/materials/approved-rock-family.json). All other shortlist entries remain unintegrated. None of these materials is enabled in ordinary worlds.

## Newly processed ambientCG terrain candidates (2026-12-12)

- [Grass001](https://ambientcg.com/view?id=Grass001): official 1K-JPG source, CC0 1.0, provider dimension 140 cm (1.4 m tile); Color, OpenGL Normal, and Roughness converted to 512/1024 WebP.
- [Ground056](https://ambientcg.com/view?id=Ground056): official 1K-JPG source, CC0 1.0, provider dimension 160 cm (1.6 m tile); wet beach sand; Color, OpenGL Normal, and Roughness converted to 512/1024 WebP.
- The source packages also contain Ambient Occlusion and Displacement. They are inventoried in source-package map metadata, but current shared runtime material sets only consume Color, NormalGL, and Roughness; neither AO nor height/displacement is falsely represented as active. No ordinary-world material changed.
- Source archive and individual map SHA-256 values are recorded in `src/rendering/approvedAmbientCGFamilySources.json`; output SHA-256, actual dimensions, bytes, and source hashes are in `public/assets/development-island/materials/approved-ambient-terrain-family.json`.
- Both use CC0 as published by [ambientCG](https://docs.ambientcg.com/license/).

- [Bark014](https://ambientcg.com/view?id=Bark014): official 1K-JPG source, CC0 1.0, provider dimension 1.2 m; Color, OpenGL Normal, and Roughness converted to 512/1024 WebP and assigned only to Development Island tree-trunk instances. Source/output hashes are in the Bark source/output manifests. AO and displacement are not consumed by the current runtime shader.

## v0.19 menu key art and playtest models

- `public/assets/world-art/ui-v19/{coast,forest}.webp` and their `-mask.webp` files: original Tideland renders. Source `tools/world-art/ui/render_keyart.py` (Blender 5.2.2, V4 project models), encoded with `tools/world-art/ui/encode-keyart.mjs`. The masks drive the motion of water, clouds and plants. No third-party pictures.
- Ore shapes (`src/rendering/oreVisuals.ts`), weak-spot cross (`src/rendering/surfaceMark.ts`), driftwood and rain barrel (`src/rendering/campProps.ts`), birds (`src/rendering/AmbientBirds.ts`) and Development Island signs are built in code and use texture sets already listed here.
