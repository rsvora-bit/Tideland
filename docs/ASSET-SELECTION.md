# Owner asset selections and license register

Roman explicitly selected the following two exact IDs on 2026-12-07 for the first Development Island prototype only. This authorizes preparation/import for the isolated pilot, not production promotion. Pilot files are prepared and locally QA-captured; owner visual acceptance and production promotion remain pending.

| Provider / asset ID | Source / license evidence | Intended use | Owner approval | Integration commit |
| --- | --- | --- | --- | --- |
| Poly Haven / `rock_01` | [Asset](https://polyhaven.com/a/rock_01), [CC0](https://polyhaven.com/license), Rob Tuytel | Rock/boulder surface, preserve existing mesh/collision | Roman — 2026-12-07 — island pilot only | CP26 Development Island preview; production promotion not approved |
| ambientCG / `Ground085` | [Asset](https://ambientcg.com/view?id=Ground085), [CC0](https://docs.ambientcg.com/license/), ambientCG source credit; individual author not recorded | Soil/rocky forest ground material | Roman — 2026-12-07 — island pilot only | CP26 Development Island preview; production promotion not approved |

No automatic substitution, download or integration of unapproved assets. Record author, license, source, modifications and exact map files for each approved asset.

## Acceptance evidence per selected asset

Record source-file hashes, map/channel conversions, license/attribution, owner selection, sandbox fixture version and screenshot/evidence links, island acceptance, full-world integration SHA, multi-seed/legacy-save and performance evidence, separate full-world acceptance, final default/fallback state. An accepted ID cannot be substituted without a new owner decision. Keep source records even if a candidate is rejected or reverted.

## First pilot preparation

The pilot record is in [APPROVED-DEVELOPMENT-MATERIALS.md](APPROVED-DEVELOPMENT-MATERIALS.md). Source hashes, exact selected channels, CC0 evidence, transformations and all output hashes are recorded in the manifest. Development Island QA proved the 512/1024/2048 direct file requests and decoded dimensions, with original fallback. No unapproved `rock_ground` or other material was substituted. Island owner visual acceptance and normal-world acceptance are separate gates; neither has occurred.

## Checkpoint 26 implementation record — 2026-12-07

The owner-approved pilot is implemented only in Development Island preview fixtures. Exact source filenames, dimensions, byte counts, SHA-256 values, variants and output hashes are recorded in [`public/assets/development-island/materials/manifest.json`](../public/assets/development-island/materials/manifest.json) and summarized in [APPROVED-DEVELOPMENT-MATERIALS.md](APPROVED-DEVELOPMENT-MATERIALS.md). Only albedo/color, OpenGL +Y normal, and roughness maps are retained in the runtime prototype. No full-world promotion or owner visual acceptance is claimed.

The focused CP26 follow-up corrected the Ground085 roughness source SHA-256 and added nested-base URL, sampler-cache, and new-world filtering regressions. Paired, actual-game screenshot evidence is available locally at `test-results/development-island/material-ab-comparison.png`; the source images and local-only status are described in [APPROVED-DEVELOPMENT-MATERIALS.md](APPROVED-DEVELOPMENT-MATERIALS.md). Next evaluation after owner visual review: use the approved maps on real existing rock and terrain meshes on the Development Island, including wet-surface conditions. Production world remains on original materials.
