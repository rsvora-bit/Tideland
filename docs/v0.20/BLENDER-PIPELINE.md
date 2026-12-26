# From Blender to the game

Same way as the packs of v0.19 (`models-v6`). The new packs are `models-v7`; the old ones are not overwritten. Blender 5.2 made the last packs; note the version you use in the provenance file.

| Step | Command or file |
| --- | --- |
| 1. Brief | `docs/v0.20/data/manifest.generated.json` → `items[]` by `itemId` |
| 2. Model | new script `tools/world-art/build_items_v7.py`, which loads the helpers of `build_stations_v6.py` (`Asset`, `ring`, `lathe`) as that script loads `build_props.py` |
| 3. Export | `blender -b --factory-startup -P tools/world-art/build_items_v7.py -- assets-qa/env-art/models-v7/raw [items_v7,held_v7,stations_v7]` |
| 4. Look | `tools/world-art/preview.py`: front, side, top, all levels of detail |
| 5. Compress | `node tools/world-art/pack-glb.mjs public/assets/world-art/models-v7 assets-qa/env-art/models-v7/raw/items_v7.glb` |
| 6. Icon | `blender -b --factory-startup -P tools/world-art/render_icons_v4.py -- <pngDir> 1/1 <itemId,...> <file.glb>` then `node tools/world-art/pack-icons.mjs <pngDir> <outDir>` |
| 7. Provenance | entry in the provenance document: author, script, Blender version, surfaces used, date |
| 8. Hand-over | contact sheet and a list of finished ItemIds; Claude puts them into the game |

On the Mac, Blender is at `/Applications/Blender.app/Contents/MacOS/Blender`.

## Names

- Node: `<ItemId>__lod<0|1|2>__<slot>`, for a moving part `<ItemId>__lod0__<slot>__<part>` (`rotor`, `door`, `needle`, `handle`).
- Files: `items_v7.glb` (ground), `held_v7.glb` (hand), `stations_v7.glb` (placed), `pieces_v7_<wood|stone|metal>.glb` (building), `sites_v7.glb` (places and vehicles).
- Blender front is −Y, which becomes glTF +Z. Units are metres, scale applied.

## Checks by script

`tools/world-art/audit-assets.mjs` and a new `tools/world-art/check_v7.mjs` (work package X01) compare each file with the manifest: node names, three levels, triangles within the brief + 10 %, size within 5 %, lowest point at 0 ± 5 mm, only known slots, no empty or doubled nodes, UVs and normals present.

## Rules

- Everything is made by a script or has its `.blend` in the repository. Nothing is downloaded.
- Never overwrite an approved source; a new try gets a new file.
- New packs stay out of the production build until they are approved: check `npm run verify:world-art-production-assets`.
- Download: the whole version may add at most 12 MB to `public/assets/world-art` (122 MB on disk today). This is a proposal for the first measurement, not a measured need.
