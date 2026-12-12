# World Overhaul — candidate asset catalog

First rock/soil shortlist verified on provider pages, 2026-12-07. CP27–CP31 exercise the original `rock_01`/`Ground085` pilot, five additional selected rock materials and three selected soil materials. On 12 December the shared Development Island preview/cache was extended through rock, terrain, coast, grass, snow, bark, wood, masonry and metal/industrial. Fifty selected material IDs are now represented as isolated candidates; all remain unapproved for ordinary-world promotion. The selected Poly Haven `fern_02` model is additionally available as a Development Island-only foliage pilot. Other vegetation/building/prop selection entries have no runtime binaries.

| Category | Candidates to collect | Status |
| --- | --- | --- |
| Terrain | Soil, mud, grass, sand, forest ground | Six soil IDs, three coast sand IDs, five grass/forest-ground IDs, and three snow/ice IDs are verified as Development Island candidates; other ground families pending |
| Stone | Rock, cliffs, boulders, moss | First shortlist collected |
| Vegetation | Fern `fern_02` model pilot; four bark, six wood, five masonry, and six metal/industrial material candidates | Bark maps switch on island trunks; wood, stone and metal candidates use real construction-grade fixtures. Leaves/needles/grass/bush model families remain pending |
| Built surfaces | Wood, weathered metal, concrete | Selected 6 wood, 5 masonry and 6 metal/industrial materials; candidates remain island-only |
| Coast / atmosphere | Water surface details, coast, sky references | Awaiting search |
| Props | Original or licensed assets for existing objects | Awaiting search |

Each real candidate: provider and exact asset ID, name/preview, source URL, author, license evidence, maps and resolution, intended material/model, performance cost, approval status. Never present placeholder IDs as real provider IDs. See [selection log](ASSET-SELECTION.md).

## Candidate workflow

Status per family: collected → license checked → owner selected → island pilot → island approved → full-world integration → full-world accepted (or rejected/fallback). Add only actual provider IDs with verified links and previews. Capture map-channel convention, texel scale, compressed download size and GPU memory estimate, planned graphics presets, model LOD/triangle/alpha/collider requirements as applicable. Refer to [Development Island](DEVELOPMENT-ISLAND.md) and [delivery plan](V0.17.0-OVERHAUL-PLAN.md). No imported files until owner selection.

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
