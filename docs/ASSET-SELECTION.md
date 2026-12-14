# Owner asset selections and license register

For the historical first pilot, Roman explicitly selected the following two exact IDs on 2026-12-07 for the first Development Island prototype only. This authorizes preparation/import for the isolated pilot, not production promotion. Pilot files are prepared and locally QA-captured; owner visual acceptance and production promotion remain pending.

| Provider / asset ID | Source / license evidence | Intended use | Owner approval | Integration commit |
| --- | --- | --- | --- | --- |
| Poly Haven / `rock_01` | [Asset](https://polyhaven.com/a/rock_01), [CC0](https://polyhaven.com/license), Rob Tuytel | Rock/boulder surface, preserve existing mesh/collision | Roman — 2026-12-07 — isolated Development Island pilot | CP27 Candidate applies to real island rock meshes; production promotion not approved |
| ambientCG / `Ground085` | [Asset](https://ambientcg.com/view?id=Ground085), [CC0](https://docs.ambientcg.com/license/), ambientCG source credit; individual author not recorded | Soil/rocky forest ground material | Roman — 2026-12-07 — isolated Development Island pilot | CP27 Candidate applies to a conforming patch of real island terrain; production promotion not approved |
| Poly Haven / `rock_boulder_dry` | [Asset](https://polyhaven.com/a/rock_boulder_dry), [CC0](https://polyhaven.com/license), Dimitrios Savva / Rico Cilliers | Dry boulder texture test on existing island rock meshes | Roman — selected in the v0.17 owner register — Development Island only | 1K source, 512/1024 derived; normal-world promotion not approved |
| Poly Haven / `rock_face` | [Asset](https://polyhaven.com/a/rock_face), [CC0](https://polyhaven.com/license), Greg Zaal / Dario Barresi | Rock face texture test on existing island rock meshes | Roman — selected in the v0.17 owner register — Development Island only | 1K source, 512/1024 derived; normal-world promotion not approved |
| Poly Haven / `mossy_rock` | [Asset](https://polyhaven.com/a/mossy_rock), [CC0](https://polyhaven.com/license), Rob Tuytel | Moss-covered rock test on existing island rock meshes | Roman — selected in the v0.17 owner register — Development Island only | 1K source, 512/1024 derived; normal-world promotion not approved |
| Poly Haven / `seaside_rock` | [Asset](https://polyhaven.com/a/seaside_rock), [CC0](https://polyhaven.com/license), Dimitrios Savva | Coastal rock test on existing island rock meshes | Roman — selected in the v0.17 owner register — Development Island only | 1K source, 512/1024 derived; normal-world promotion not approved |
| Poly Haven / `rock_boulder_cracked` | [Asset](https://polyhaven.com/a/rock_boulder_cracked), [CC0](https://polyhaven.com/license), Dimitrios Savva / Dario Barresi | Cracked boulder test on existing island rock meshes | Roman — selected in the v0.17 owner register — Development Island only | 1K source, 512/1024 derived; normal-world promotion not approved |

No automatic substitution, download or integration of unapproved assets. Record author, license, source, modifications and exact map files for each approved asset.

| Poly Haven / `dirt` | [Asset](https://polyhaven.com/a/dirt), [CC0](https://polyhaven.com/license), Charlotte Baglioni | Soil test on conforming Development Island terrain patch | Roman — exact ID in the v0.17 owner selection register — Development Island only | 1K source, 512/1024 derived; normal-world promotion not approved |
| Poly Haven / `mud_forest` | [Asset](https://polyhaven.com/a/mud_forest), [CC0](https://polyhaven.com/license), eye-candy.xyz | Wet forest soil test on conforming Development Island terrain patch | Roman — exact ID in the v0.17 owner selection register — Development Island only | 1K source, 512/1024 derived; normal-world promotion not approved |
| Poly Haven / `forest_floor` | [Asset](https://polyhaven.com/a/forest_floor), [CC0](https://polyhaven.com/license), eye-candy.xyz | Leaf litter/forest floor test on conforming Development Island terrain patch | Roman — exact ID in the v0.17 owner selection register — Development Island only | 1K source, 512/1024 derived; normal-world promotion not approved |
| Poly Haven / `fern_02` | [Asset](https://polyhaven.com/a/fern_02), [CC0](https://polyhaven.com/license), Rob Tuytel / Rico Cilliers | Fern model and alpha/PBR material pilot | Roman — approved model in the World Overhaul plan — Development Island only | Official 1K GLTF/textures; candidate LOD0–LOD3; ordinary-world promotion not approved |

## Acceptance evidence per selected asset

Record source-file hashes, map/channel conversions, license/attribution, owner selection, sandbox fixture version and screenshot/evidence links, island acceptance, full-world integration SHA, multi-seed/legacy-save and performance evidence, separate full-world acceptance, final default/fallback state. An accepted ID cannot be substituted without a new owner decision. Keep source records even if a candidate is rejected or reverted.

## First pilot preparation

The original two-material pilot record is in [APPROVED-DEVELOPMENT-MATERIALS.md](APPROVED-DEVELOPMENT-MATERIALS.md). CP30 adds five selected Poly Haven rock surfaces; subsequent batches add six selected soil/gravel, three selected coast, and five selected grass/forest-ground and three selected snow/ice materials to the shared Development Island material cache. Source SHA-256, MD5, size, author, tile scale and output hashes are recorded in [`approvedRockFamilySources.json`](../src/rendering/approvedRockFamilySources.json), [`approved-rock-family.json`](../public/assets/development-island/materials/approved-rock-family.json), [`approvedSoilFamilySources.json`](../src/rendering/approvedSoilFamilySources.json), [`approved-soil-family.json`](../public/assets/development-island/materials/approved-soil-family.json), and [`approvedCoastFamilySources.json`](../src/rendering/approvedCoastFamilySources.json) / [`approved-coast-family.json`](../public/assets/development-island/materials/approved-coast-family.json), and corresponding grass and snow source/output manifests. None is approved for ordinary-world rollout. Island owner visual acceptance and normal-world acceptance are separate gates.

## Checkpoint 26 implementation record — 2026-12-07

The owner-approved pilot is isolated to Development Island. Exact source filenames, dimensions, byte counts, SHA-256 values, variants and output hashes are recorded in [`public/assets/development-island/materials/manifest.json`](../public/assets/development-island/materials/manifest.json) and summarized in [APPROVED-DEVELOPMENT-MATERIALS.md](APPROVED-DEVELOPMENT-MATERIALS.md). Only albedo/color, OpenGL +Y normal, and roughness maps are retained in the runtime prototype. No full-world promotion or owner visual acceptance is claimed.

The focused CP26 follow-up corrected the Ground085 roughness source SHA-256 and added nested-base URL, sampler-cache, and new-world filtering regressions. CP27 applies the candidates to 46 real UV-bearing island rock meshes and a 16 × 16 m real-terrain patch, including dry/storm screenshot pairs. Production world remains on original materials. Screenshot artifacts are locally ignored during QA and uploaded by the Development Island CI job for review.

## Expanded owner selection — 2026-12-07, recorded 2026-12-08

The authoritative exact selection register is [asset-selection-v0.17.json](asset-selection-v0.17.json): 81 material/model request rows across 14 families and 16 source models. Current macOS intake and output coverage is summarized in [Material and Model Inventory](MATERIAL-MODEL-INVENTORY.md). Eighty rows have a Development Island or isolated Test World candidate/pilot. `fir_tree_01` now has a source-verified bounded, compressed island-only model candidate; only `pine_tree_01` remains deferred because its official 1K GLTF references an exceptionally large geometry binary. `periwinkle_plant` has only a CC0, hash-verified atlas-inspection preview documented in `approvedPolyHavenPeriwinkleAtlasSources.json`; its model, UV assignment, and world use are explicitly not approved. Candidate availability is not owner visual acceptance or production promotion. No fabricated hashes or substituted IDs. Model-derived groups after # are symbolic requests, not provider IDs. Preserve the historical pilot record above.

| Family | Entries |
| --- | ---: |
| rocks | 8 |
| soil | 8 |
| grass | 6 |
| coast | 5 |
| snow-ice | 4 |
| bark | 6 |
| foliage | 6 |
| understory | 6 |
| wood | 6 |
| metal | 6 |
| masonry | 5 |
| equipment | 5 |
| industrial | 7 |
| water | 3 |

Update 2026-12-12: the official Poly Haven source is now available and CC0 map provenance has been verified. `metal_plate_03` is integrated as an isolated Development Island metal candidate only; ordinary-world fallback remains unchanged. See `approvedMetalPlate03Sources.json` and the checked family manifest. Source/model count is not runtime unique texture count.
