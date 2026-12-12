# World Overhaul — candidate asset catalog

First rock/soil shortlist verified on provider pages, 2026-12-07. Two exact IDs are owner-selected for the isolated first pilot: `rock_01` and `Ground085`. Other entries remain unapproved candidates. CP27–CP31 now exercise ten selected IDs on the isolated Development Island: the original rock_01/Ground085 pair, five selected rock materials, and three selected soil materials. The selected Poly Haven `fern_02` model is additionally available as a Development Island-only foliage pilot. Other vegetation/building/prop selection entries have no runtime binaries. Production promotion remains unapproved.

| Category | Candidates to collect | Status |
| --- | --- | --- |
| Terrain | Soil, mud, grass, sand, forest ground | Three selected soil IDs verified and on Development Island; remaining IDs pending |
| Stone | Rock, cliffs, boulders, moss | First shortlist collected |
| Vegetation | Fern `fern_02` model pilot | One selected fern model isolated on the Development Island; bark/leaves/needles/grass/bush material families pending exact IDs and owner selection |
| Built surfaces | Wood, weathered metal, concrete | Awaiting search |
| Coast / atmosphere | Water surface details, coast, sky references | Awaiting search |
| Props | Original or licensed assets for existing objects | Awaiting search |

Each real candidate: provider and exact asset ID, name/preview, source URL, author, license evidence, maps and resolution, intended material/model, performance cost, approval status. Never present placeholder IDs as real provider IDs. See [selection log](ASSET-SELECTION.md).

## Candidate workflow

Status per family: collected → license checked → owner selected → island pilot → island approved → full-world integration → full-world accepted (or rejected/fallback). Add only actual provider IDs with verified links and previews. Capture map-channel convention, texel scale, compressed download size and GPU memory estimate, planned graphics presets, model LOD/triangle/alpha/collider requirements as applicable. Refer to [Development Island](DEVELOPMENT-ISLAND.md) and [delivery plan](V0.17.0-OVERHAUL-PLAN.md). No imported files until owner selection.

## Pilot shortlist — rock and soil

Provider previews are available at the linked asset pages. Source resolutions are provider maxima, not game targets. Exact runtime file sizes/hashes and channel conversion are recorded for the selected pilot; other candidates are only shortlist references.

| Provider / exact ID | Author / source credit | Material and intended use | Source max | Available channels (page evidence) |
| --- | --- | --- | --- | --- |
| [Poly Haven / rock_01](https://polyhaven.com/a/rock_01) | Rob Tuytel | Grey weathered solid rock; boulder/rock face pilot, 1.5 m source width | 8K | Diffuse, Normal GL, Rough, AO |
| [Poly Haven / rock_surface](https://polyhaven.com/a/rock_surface) | Amal Kumar | Brown coarse eroded rock; alternative boulder surface, 2 m | 16K | Diffuse, Normal GL, Rough, AO |
| [Poly Haven / rock_ground](https://polyhaven.com/a/rock_ground) | Rob Tuytel | Broken gravel/stone ground; rocky terrain blend, 1.5 m | 8K | Diffuse, Normal GL, Rough, AO |
| [Poly Haven / rock_ground_02](https://polyhaven.com/a/rock_ground_02) | Rob Tuytel | Rocky soil with small moss patches; coastal transition, 3 m | 8K | Diffuse, Normal GL, Rough, AO |
| [Poly Haven / dirt](https://polyhaven.com/a/dirt) | Charlotte Baglioni | Compact dusty soil with gravel; bare soil pilot, 2 m | 8K | Diffuse, Normal GL, Rough, AO |
| [ambientCG / Ground085](https://ambientcg.com/view?id=Ground085) | ambientCG (individual author not shown) | Brown rocky forest soil; alternative ground | 8K | PBR archive; exact channel list verify before import |
| [ambientCG / Ground024](https://ambientcg.com/view?id=Ground024) | ambientCG (individual author not shown) | Mossy muddy forest floor; wet ground transition | 8K | PBR archive; exact channel list verify before import |

License evidence: [Poly Haven CC0](https://polyhaven.com/license) and [ambientCG CC0](https://docs.ambientcg.com/license/). Source credit retained even where attribution is not required. Do not copy website-only renders/logos into repository; use source-page links for preview. Both ambientCG candidates list full 1K JPG packages around 10 MB, 2K packages 35/33 MB respectively; these are source ZIPs, not optimized runtime transfer sizes. Poly Haven pages provide individual channel downloads. For game runtime use only needed maps and selected variants (see [graphics specification](GRAPHICS-SETTINGS-3.md)).

Owner selection (2026-12-07): Poly Haven `rock_01` and ambientCG `Ground085`, approved only for the first Development Island pilot. All other candidates remain unapproved. See [selection register](ASSET-SELECTION.md) for scope and pending evidence.

## Selected pilot implementation status — 2026-12-07

The first prototype used owner-selected `rock_01` and `Ground085`. CP30 adds the owner-selected `rock_boulder_dry`, `rock_face`, `mossy_rock`, `seaside_rock`, and `rock_boulder_cracked` as opt-in rock-surface candidates on the Development Island. Their source/output provenance and 512/1024 variants are recorded in [`approvedRockFamilySources.json`](../src/rendering/approvedRockFamilySources.json) and [`approved-rock-family.json`](../public/assets/development-island/materials/approved-rock-family.json). All other shortlist entries remain unintegrated. None of these materials is enabled in ordinary worlds.
