# Owner asset selections and license register

Roman explicitly selected the following two exact IDs on 2026-12-07 for the first Development Island prototype only. This authorizes preparation/import for the isolated pilot, not production promotion. No files imported or visual acceptance recorded yet.

| Provider / asset ID | Source / license evidence | Intended use | Owner approval | Integration commit |
| --- | --- | --- | --- | --- |
| Poly Haven / `rock_01` | [Asset](https://polyhaven.com/a/rock_01), [CC0](https://polyhaven.com/license), Rob Tuytel | Rock/boulder surface, preserve existing mesh/collision | Roman — 2026-12-07 — island pilot only | Pending |
| ambientCG / `Ground085` | [Asset](https://ambientcg.com/view?id=Ground085), [CC0](https://docs.ambientcg.com/license/), ambientCG source credit; individual author not recorded | Soil/rocky forest ground material | Roman — 2026-12-07 — island pilot only | Pending |

No automatic substitution, download or integration of unapproved assets. Record author, license, source, modifications and exact map files for each approved asset.

## Acceptance evidence per selected asset

Record source-file hashes, map/channel conversions, license/attribution, owner selection, sandbox fixture version and screenshot/evidence links, island acceptance, full-world integration SHA, multi-seed/legacy-save and performance evidence, separate full-world acceptance, final default/fallback state. An accepted ID cannot be substituted without a new owner decision. Keep source records even if a candidate is rejected or reverted.

## First pilot preparation

Follow [Graphics Settings 3.0](GRAPHICS-SETTINGS-3.md). Verify source license and exact downloaded filenames, channel availability, physical scale, hashes and source resolution before integration. Prepare 512/1024/2048 maximum-edge variants without upscaling; Ultra initially uses the highest approved available variant (at most 2048). Use OpenGL +Y normal, sRGB albedo, linear scalar maps; retain old procedural material fallback. Use only needed channels, no displacement/collider changes. Record transfer sizes and estimated memory, and verify actual selected map sizes. No unapproved rock_ground or other substitutions. Island visual acceptance and normal-world acceptance are separate gates; neither has occurred. Runtime work remains subject to CI #196 validation and island review.
