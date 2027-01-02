# Provenance of the v0.20 models and icons

Original geometry, made by scripts for Tideland (Claude Code, December 2026, Blender 5.2.2 on macOS). No external models, pictures or downloads. The packs use the surface families the game already ships. Rust was only the general reference for how recognisable an item should be; the reference pages in the item list were not opened while modelling, and nothing was copied from them.

| Pack | Script |
| --- | --- |
| `models-v7/items_v7`, `held_v7`, `stations_v7` | `tools/world-art/build_items_v7.py` |
| `models-v8/building_v8_wood`, `_stone`, `_metal` | `tools/world-art/build_structures_v8.py` |
| `models-v9/containers_v9` | `tools/world-art/build_containers_v9.py` |
| `models-v5/site_15` to `site_18`: garage, boat shed, field clinic, sunken boat | `tools/world-art/build_places_v10.py <rawDir> <kind>`, helpers of `build_outposts_v6.py`; own invented vehicles and signs, no brands |
| `models-v11/items_v11`, `held_v11`, `stations_v11`: fishing rod, bait, fish, fish trap; pry bar, barrel fire, water wheel, cable post | `tools/world-art/build_items_v11.py`, icons `render_icons_v11.py` |
| `models-v12/trains_v12`: four engines, seven wagons, bogie and axle, three details each | `tools/world-art/build_trains_v12.py`; checked with `scripts/qa/world/train-look.mjs` |
| `models-v5/site_19` to `site_21`: lighthouse, petrol station, substation | `tools/world-art/build_places_v13.py <rawDir> <kind>`, helpers of `build_places_v10.py`; no brands. Lighthouse rebuilt 2026-12-26 with an inner side of roof and walls; the earlier file is in the history at `3152d62f` |
| `models-v13/air_v13`: supply plane, propeller, crate, parachute in the air and on the ground | `tools/world-art/build_air_v13.py`; no real type or marking |
| `models-v14/items_v14`: diving tank, mask, fins, paddle, folding kayak; `ui-v19/worn-*`: the gear on the inventory figure | `tools/world-art/build_items_v14.py`, icons `render_icons_v14.py`; `ui/render_survivor_gear.py`, `ui/pack-survivor-gear.mjs` |
| `ui-v19/bench-<scene>.webp` of the seventeen new benchmark scenes | frames of the running game on seed 731942 (the last one on the Development Island) taken with the QA hooks `previewBenchmarkSceneForTest` and `benchmarkPreviewAtForTest`, reduced to 480×270; nothing painted. The scenes added in v0.22 (Outpost, Harbor, ores, wrecks, storm with fire, deep metro and others) are made the same way |
| `models-v15/craft_v15`: kayak, motor boat, fast boat, submarine | `tools/world-art/build_craft_v15.py`; own design, sounds from the recordings already listed |
| `models-v15/bike_v15`: bicycle; `items_v14`: folded bicycle, pouch of sea water | `tools/world-art/build_bike_v15.py`, `build_items_v14.py`; own design, bell and tyres are synthesised in `src/audio/synth.ts` |
| `models-v16/items_v16`, `held_v16`: 25 items made again after Roman's descriptions of 2026-12-26, and the single arrow in flight | `tools/world-art/build_items_v16.py`; own shapes, the linked wiki pictures were neither copied nor traced |
| `models-v16/held_tools_v16`: hatchet, pickaxe, hammer and torch in the hand | `tools/world-art/build-hand-tools-v16.mjs` from `items_v16`, same grips as before |
| `icons-v16`: the 25 items, lamp and revolver | `tools/world-art/render_icons_v16.py`, then `lift-dark-icons.mjs` |
| `icons-v7` | `tools/world-art/render_icons_v7.py`, then `lift-dark-icons.mjs`; rendered from the models above |

    blender -b --factory-startup -P <script> -- <rawDir>
    node tools/world-art/pack-glb.mjs assets-qa/env-art/models-v7 <rawDir>/items_v7.glb      then copy to public/assets/world-art/models-v7

The scripts load the helpers of `build_stations_v6.py` and `build_props.py` and do not change them. The older packs and icons stay in place. `npm run verify:world-art-production-assets` compares every file of the game with its copy in `assets-qa/env-art`.

## held_v7

Exported again on 2026-12-25 with Blender 5.2.2: both plate vests lean back in the hands so that their plates are seen. No model changed.

| Model | Triangles LOD0 / 1 / 2 |
| --- | --- |
| steelHatchet | 1966 / 0 / 0 |
| steelPickaxe | 1982 / 0 / 0 |
| huntingKnife | 2080 / 0 / 0 |
| waterJug | 2154 / 0 / 0 |
| mushroom | 1572 / 0 / 0 |
| oilLantern | 3534 / 0 / 0 |
| mushroomSoup | 1852 / 0 / 0 |
| herbTea | 1748 / 0 / 0 |
| driedMeat | 2608 / 0 / 0 |
| cannedFruit | 2188 / 0 / 0 |
| herbalSalve | 1392 / 0 / 0 |
| cannedFish | 2804 / 0 / 0 |
| berries | 4338 / 0 / 0 |
| cookedMeat | 2930 / 0 / 0 |
| relayAccessCard | 686 / 0 / 0 |
| sulfurOre | 10760 / 0 / 0 |
| hqMetalOre | 10320 / 0 / 0 |
| binoculars | 3408 / 0 / 0 |
| fuel | 1040 / 0 / 0 |
| leatherCap | 3136 / 0 / 0 |
| clothHeadwrap | 5468 / 0 / 0 |
| rainCape | 4966 / 0 / 0 |
| protectiveHood | 8086 / 0 / 0 |
| hide | 2172 / 0 / 0 |
| shirt | 2748 / 0 / 0 |
| pants | 1868 / 0 / 0 |
| warmJacket | 8160 / 0 / 0 |
| salvageVest | 3536 / 0 / 0 |
| yardPlate | 6060 / 0 / 0 |

## items_v7

| Model | Triangles LOD0 / 1 / 2 |
| --- | --- |
| rock | 5180 / 1280 / 80 |
| stone | 3600 / 800 / 80 |
| ore | 10360 / 2560 / 140 |
| sulfurOre | 10760 / 2752 / 140 |
| hqMetalOre | 10320 / 2560 / 140 |
| fiber | 6782 / 1724 / 220 |
| hide | 2172 / 884 / 304 |
| cookedMeat | 2930 / 394 / 84 |
| berries | 4338 / 1012 / 236 |
| shirt | 2748 / 784 / 176 |
| pants | 1868 / 604 / 116 |
| warmJacket | 8160 / 2292 / 472 |
| salvageVest | 3536 / 1216 / 364 |
| yardPlate | 6060 / 1988 / 452 |
| protectiveHood | 8086 / 1364 / 400 |
| charcoal | 2380 / 740 / 112 |
| sulfur | 936 / 360 / 164 |
| gunpowder | 2606 / 548 / 144 |
| hqMetal | 1020 / 132 / 60 |
| cloth | 7434 / 762 / 158 |
| rope | 7452 / 724 / 460 |
| leather | 1306 / 320 / 116 |
| animalFat | 2092 / 552 / 140 |
| metalPipe | 3528 / 252 / 156 |
| spring | 3576 / 1132 / 294 |
| sheetMetal | 2680 / 728 / 280 |
| glassPane | 5296 / 312 / 60 |
| tarp | 6124 / 868 / 100 |
| fuel | 1040 / 404 / 132 |
| herbs | 4876 / 1512 / 140 |
| mushroom | 1572 / 420 / 156 |
| metalBlade | 738 / 168 / 46 |
| steelHatchet | 1966 / 434 / 120 |
| steelPickaxe | 1982 / 418 / 128 |
| huntingKnife | 2080 / 292 / 56 |
| binoculars | 3408 / 988 / 220 |
| oilLantern | 3534 / 1142 / 280 |
| mushroomSoup | 1852 / 564 / 64 |
| herbTea | 1748 / 512 / 64 |
| driedMeat | 2608 / 556 / 192 |
| cannedFruit | 2188 / 548 / 120 |
| herbalSalve | 1392 / 592 / 152 |
| cannedFish | 2804 / 356 / 80 |
| waterJug | 2154 / 710 / 86 |
| leatherCap | 3136 / 720 / 196 |
| clothHeadwrap | 5468 / 1540 / 500 |
| rainCape | 4966 / 1276 / 176 |
| airFilter | 2340 / 780 / 98 |
| chestLock | 1514 / 514 / 128 |
| wiring | 3416 / 1980 / 344 |
| relayAccessCard | 686 / 360 / 28 |
| fieldShotgun | 2300 / 704 / 112 |

## stations_v7

| Model | Triangles LOD0 / 1 / 2 |
| --- | --- |
| repairBench | 4604 / 1164 / 260 |
| dryingRack | 6168 / 1544 / 352 |
| largeFurnace | 15986 / 4440 / 288 |
| campStove | 3298 / 1268 / 214 |
| fieldBed | 7316 / 1854 / 478 |
| rainCollector | 13126 / 2444 / 400 |
| windGenerator | 3814 / 1232 / 392 |
| solarPanel | 2364 / 592 / 264 |
| batteryBank | 4124 / 1348 / 180 |
| wallLamp | 2470 / 746 / 138 |
| woodenLadder | 6148 / 1770 / 252 |
| woodenSign | 1040 / 362 / 72 |
| furRug | 3040 / 1028 / 360 |

## building_v8_metal

| Model | Triangles LOD0 / 1 / 2 |
| --- | --- |
| triFoundation_metal | 148 / 52 / 52 |
| pileFoundation_metal | 968 / 264 / 60 |
| triFloor_metal | 228 / 68 / 44 |
| window_metal | 1744 / 336 / 144 |
| shutter_metal | 308 / 96 / 12 |
| halfWall_metal | 692 / 132 / 60 |
| lowWall_metal | 648 / 120 / 48 |
| frame_metal | 300 / 60 / 36 |
| hatchFloor_metal | 792 / 216 / 120 |
| hatch_metal | 304 / 108 / 12 |
| stairs_metal | 760 / 312 / 168 |
| ramp_metal | 704 / 192 / 72 |

## building_v8_stone

| Model | Triangles LOD0 / 1 / 2 |
| --- | --- |
| triFoundation_stone | 148 / 52 / 52 |
| pileFoundation_stone | 968 / 264 / 60 |
| triFloor_stone | 228 / 68 / 44 |
| window_stone | 1896 / 552 / 144 |
| shutter_stone | 528 / 156 / 24 |
| halfWall_stone | 1156 / 324 / 60 |
| lowWall_stone | 848 / 240 / 48 |
| frame_stone | 300 / 60 / 36 |
| hatchFloor_stone | 792 / 216 / 120 |
| hatch_stone | 524 / 168 / 24 |
| stairs_stone | 528 / 144 / 144 |
| ramp_stone | 704 / 192 / 72 |

## building_v8_wood

| Model | Triangles LOD0 / 1 / 2 |
| --- | --- |
| triFoundation_wood | 268 / 172 / 76 |
| pileFoundation_wood | 792 / 216 / 96 |
| triFloor_wood | 348 / 188 / 68 |
| window_wood | 1144 / 312 / 168 |
| shutter_wood | 528 / 156 / 24 |
| halfWall_wood | 748 / 204 / 96 |
| lowWall_wood | 352 / 96 / 96 |
| frame_wood | 300 / 60 / 36 |
| hatchFloor_wood | 1056 / 288 / 120 |
| hatch_wood | 524 / 168 / 24 |
| stairs_wood | 760 / 312 / 168 |
| ramp_wood | 924 / 252 / 72 |

## containers_v9

| Model | Triangles LOD0 / 1 / 2 |
| --- | --- |
| redBarrel | 1968 / 644 / 120 |
| supplyCrate | 2896 / 828 / 308 |
| toolChest | 1524 / 484 / 48 |
| medicalCase | 1084 / 308 / 48 |
| sunkenChest | 2448 / 980 / 212 |
