# v0.19.0 — final visual polish and phase 2

Working log of `transfer/claude-v019-final-integration`. Every number comes from a run recorded here; no CI or RTX run is claimed.

## Asset provenance

| Runtime asset | Source | How it is made | Licence |
| --- | --- | --- | --- |
| `public/assets/world-art/models-v5/ore_{stone,metal,sulfur,hqmetal}.glb` | `tools/world-art/build_ores_v5.py` (Blender 5.2.2) | `Blender -b --factory-startup -P tools/world-art/build_ores_v5.py -- <outDir>`; three shapes per kind, three detail levels, fixed seeds | original project work, no external source |
| driftwood, stranded branches, fallen trunks | `src/rendering/woodVisuals.ts` | built in code from fixed seeds; bark uses the existing v4 bark texture | original project work |
| berry clusters | `src/rendering/berryVisuals.ts` | built in code on the existing bush | original project work |

`models-v4/ore_*.glb` stay in the repository unchanged.

## C. Resources and collisions

- Ores continue 0.7 m below ground, lean with the slope and sink until their outline meets the soil. The collider follows the drawn shape at every mining stage.
- Mining cuts are measured on the rock itself. The new unit test found that measuring them on the bounding box left some rocks unchanged after the first stage.
- Wood pickups, stranded branches and fallen trunks share one bark material with growth rings on the breaks and have three detail levels.
