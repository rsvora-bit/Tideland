# Visual catalogue — every model and material

Audit of v0.19.0, 2026-12-22, checked again on 2026-12-24. The release closure changed no model or texture. "Before" is `ef19cbcc`. The list comes from the running game: a new world
(seed 731942, revision 7), an older world (revision 6) and the Development Island were loaded and every drawn object,
its material and its texture maps were written out. Repeat it with `scripts/qa/visual/scene-inventory-qa.mjs`; the check
fails when a surface outside the current art set appears in a new world.

Status: **Replaced** in this pass · **Current** already on the new art, unchanged · **Kept** older on purpose, with the reason.

## Replaced in this pass

| What the player sees | Before | Now | Unchanged by design |
| --- | --- | --- | --- |
| Granite outcrops (160) | v0.16 surface with stretched procedural maps | V4 boulders with their own cavities, moss and grain; stone of the landforms | position, size, collider |
| Cliff slabs (22) | same | V4 crags, same stone | position, size, collider |
| Shore pebbles (2,037), broken-stone debris (25) | faceted solids in one grey | authored stones, triplanar granite, tint by biome | position, footprint |
| Bark on all trees | tinted plain bark with one repeat | bark of oak, conifer and birch with the authored trunk colour | tree shape, collider, wood yield |
| Stranded branches (235) | v0.16 driftwood with a flat brown | three V4 driftwood shapes, silver-grey wood | position |
| Kelp (214) | generated ribbons in one green | `kelp_b` | position |
| Twig litter (639) | generated twigs | `branch_litter` with bark | position |
| Marsh pools (36) | flat pool with a plain surface | shallow water with depth, ripples and sky colour | position, shape |
| Rain barrel stones | painted grey | granite | collider |
| Hatchet, pickaxe, rock, torch, hammer, bow, spear in hand | CP03 prototype models | the models of the dropped items at hand detail | grips, clips, timing, reach |
| Revolver in hand | CP03 prototype | new model with a fluted drum, trigger and wooden grip | grip, reload clip, muzzle point |
| Arrow in flight | cylinder and cone in plain colours | the arrow item model | path, hit test |
| Old wreck and cargo in older saves | plain-coloured planks | V4 wood, steel, rust and paint on the old layout | layout, collider, loot |

## Replaced on 2026-12-24

| What the player sees | Before | Now | Unchanged by design |
| --- | --- | --- | --- |
| Revolver on the ground and its icon | earlier, simpler shape | the revolver of the hand, `models-v5/revolver.glb` (three detail levels) | item, ammunition |
| Tents and sails of older worlds | plain colour | woven V4 canvas in their dyed colour | layout, loot |
| Rocks, pebbles, kelp, twigs and branches on the Development Island | first-generation surfaces | the art of the main island | positions, colliders, comparison pieces |
| Seven abandoned places (new worlds) | – | built from the V4 industrial set | – |

## Added in the last package (2026-12-24)

| What the player sees | Before | Now | Unchanged by design |
| --- | --- | --- | --- |
| Workbench I, II, III | V4 benches | three separate models in `models-v6/stations_v6.glb`, new icons | footprint, station kind, contents of saves |
| Field kitchen, reinforced chest | – | `models-v6/stations_v6.glb`, carried kits, icons | – |
| Blue and yellow barrel, junk heap, food crate, supply bag (new worlds) | – | `models-v6/containers_v6.glb`, three detail levels, drawn as instances | – |
| Canned food, water bottle, soup, stew, goulash | – | `models-v6/items_v6.glb`, `held_v6.glb`, icons | – |
| Squirrel, crab, frog, butterfly, dragonfly | – | models built in code, `src/rendering/Critters.ts` | – |
| Weak spot | red cross with a ring | plain red cross on the surface | rules of the bonus |
| Alder, bushy alder, willow, low willow, dune pine, wind pine, aspen, rowan (new worlds) | – | `models-v5/woods.glb`, `tools/world-art/build_woods_v6.py`; `oak_b` and `spruce_b` are planted too | wood yield, felling |
| Map | flat colours, blocky edges when near | relief, contours and coast painted from the height grid | places, coordinates |

Final hotfix, 2026-12-24: no new models. The workbench tree draws the existing item icons; the arms that push up are the arms of the hand models; name plates of the Development Island samples are drawn by the game.

Triangles and sources of the v6 set: [ART-V6](worklog/2026-12-24/ART-V6.md).

## Current, not changed

| Family | Models | Materials |
| --- | --- | --- |
| Ground, sea, sky | island ground, shoreline, horizon (6 massifs), water, sky, clouds | landscape ground and horizon shaders |
| Landforms | 5 boulders, 2 screes, 2 crags, ridge, ledge, 3 cliff faces, 2 sea stacks, reef, tide boulders, arch, hoodoo, mesa | triplanar granite and sandstone |
| Trees | oak 5, birch 4, beech 4, spruce 6, fir 4, pine 5, palm 3 | foliage atlas; bark replaced above |
| Dead wood | 3 logs, 3 stumps, 2 snags, windthrow | nature bark |
| Undergrowth | 21 V4 plants: grasses, ferns, heather, reeds, shrubs, flax | V4 understory atlas |
| Ground detail | cones, leaf piles, moss, mushrooms, twigs, 7 flowers, stones, shells | nature plain, moss, rock |
| Resources | stone, metal, sulfur and high-quality metal ore (3 shapes each, 3 mined stages), berries, driftwood pile, fibre plants | Ore, Berries, loose bark |
| Buildings | foundation, wall, doorway, door, floor and roof in wood, stone and metal | V4 wood, masonry, metal |
| Stations | all 15 kinds, and 11 packed kits | V4 wood, steel, paint, rust, stone, canvas, plastic, glass |
| Landmarks | 8 sites, near and far model | V4 industrial set |
| Wildlife and people | boar, wolf, deer, hare, fox, goat, bear, scavenger | V4 fur, skin, cloth |
| Items | 42 item models and 11 kits on the ground; 53 inventory icons rendered from them | V4 sets |
| First person | gloves and arms, cleaver, maul, shotgun, food, tools and clothing in hand | V4 sets |
| Interface | menu, HUD, inventory, map, loading picture, logo | UI v19 |
| Effects | flames, smoke, rain, splashes, puddles, sparks, birds, ground stains | shaders and small generated masks |

## Kept on purpose

| What | Where | Reason |
| --- | --- | --- |
| Shapes of the old landmarks | worlds up to revision 6 | Loot, colliders and player bases stand around them. Large surfaces have V4 textures; small fittings are still plain colours. |
| `assets/world` wreck, crate, drum and driftwood | worlds up to revision 6, Development Island | Same reason. New worlds no longer download them. |
| `assets/world/legacy-v0.16` rocks | never drawn when V4 loads | Their bounds define rock colliders in every save. They also appear if V4 rocks fail to load. |
| `assets/world` trees and generated canopy | never drawn when V4 loads | Fallback, and trunk collider reference. |
| Built-in station meshes with 128 px maps | hidden behind the V4 stations | Fallback; they own the station collider and moving-part timing. |
| Flat horizon and old road mesh | hidden in new worlds | Fallback for the landscape set. |
| `*_proto.glb` hand tools | test builds only | Fixtures of the viewmodel tests. Production builds contain none. |
| `assets/development-island` | Development Island | Material comparison yard. |

### What is really downloaded

Counted from the requests of the running game (`npm run test:asset-requests`, seed 731942). The check fails when a file is missing, a fallback is reported, or a first-generation file outside this list appears.

| World | Files | First-generation files among them, and why |
| --- | --- | --- |
| New (revision 8) | 123 | 14 rocks of `legacy-v0.16`: rock colliders and fallback |
| Older (revision 6) | 129 | the same 14, and two hulls, wreck section, driftwood, crate and drum: the saved layout and its colliders stand on them; surfaces are V4 |
| Development Island | 234 | the same 14, and boulder, driftwood, alpine rock and cliff slab as comparison pieces |

Never requested in normal play, kept as fallback or for the asset verifier and its tests: `assets/world` trees and remaining first-generation rocks. No file was deleted in this pass, because every remaining old file has one of these uses.

## Removed files

| Files | Size | Why it is safe |
| --- | --- | --- |
| `public/assets/icons/*.svg` (53) | 19 kB | No code, style, test or page used them; every item icon points to `assets/items` or `icons-v4`. |
| `public/assets/world-art/models-v4/ore_*` (8) | 2.1 MB | Replaced by `models-v5/ore_*`. The sources stay in `assets-qa/env-art/models-v4`. |

`assets/items/*.webp` stays: it is the icon fallback and a unit test guards it. How removal was checked: requests of all
three world types, exact path search in source, tests, scripts, CI and documents, the asset verifiers, and a run with
the new files missing (`scenery-fallbacks-qa.mjs`).

## Model files

Every production model of the current set.

| File | Models |
| --- | --- |
| `models-v4/arid.glb` | arch_a, hoodoo_a, mesa_a |
| `models-v4/beech.glb` | beech_a, beech_b, beech_sapling, beech_young |
| `models-v4/birch.glb` | birch_a, birch_b, birch_sapling, birch_young |
| `models-v4/boulders.glb` | boulder_a, boulder_b, boulder_c, boulder_d, boulder_e, scree_a, scree_b |
| `models-v4/building_metal.glb` | door_metal, doorway_metal, floor_metal, foundation_metal, roof_metal, wall_metal |
| `models-v4/building_stone.glb` | door_stone, doorway_stone, floor_stone, foundation_stone, roof_stone, wall_stone |
| `models-v4/building_wood.glb` | door_wood, doorway_wood, floor_wood, foundation_wood, roof_wood, wall_wood |
| `models-v4/coastal.glb` | cliff_face_a, sea_stack_a, tide_boulders_a, wave_shelf_a |
| `models-v4/coastalBoar.glb` | coastalBoar |
| `models-v4/deadwood.glb` | branch_litter, log_birch, log_conifer, log_mossy, snag_broad, snag_conifer, stump_birch, stump_conifer, stump_oak, windthrow_spruce |
| `models-v4/fir.glb` | fir_a, fir_b, fir_sapling, fir_young |
| `models-v4/fp_arms_v4.glb` | gloves, sleeves and hand skeleton |
| `models-v4/fp_grips_v4.glb` | grip poses and clips |
| `models-v4/held_tools_v4.glb` | hatchet, pickaxe, hammer, spear, torch, rock, bow, salvageRevolver |
| `models-v4/held_v4.glb` | arrow, bandage, berries, boots, canteen, cookedMeat, docksideCleaver, fieldShotgun, hide, homesteadCore, hqMetalOre, pants, plan, protectiveHood, quarryMaul, rawMeat, relayAccessCard, salvageVest, shirt, sulfurOre, traumaKit, warmJacket, yardPlate |
| `models-v4/islandDeer.glb` | islandDeer |
| `models-v4/islandScavenger.glb` | islandScavenger |
| `models-v4/islandWolf.glb` | islandWolf |
| `models-v4/items.glb` | arrow, bandage, berries, boots, bow, canteen, cookedMeat, docksideCleaver, fiber, fieldShotgun, gears, hammer, hatchet, hide, hqMetalOre, machineParts, metal, ore, pants, pickaxe, pistolAmmo, plan, protectiveHood, quarryMaul, rawMeat, relayAccessCard, rock, salvageRevolver, salvageVest, scrap, shirt, shotgunShells, spear, stone, sulfurOre, techParts, torch, traumaKit, warmJacket, wiring, wood, yardPlate |
| `models-v4/mountain.glb` | crag_a, crag_b, ledge_a, ridge_a |
| `models-v4/oak.glb` | oak_a, oak_b, oak_coast, oak_sapling, oak_young |
| `models-v4/palm.glb` | palm_a, palm_b, palm_young |
| `models-v4/pine.glb` | pine_a, pine_b, pine_coast, pine_sapling, pine_young |
| `models-v4/spruce.glb` | spruce_a, spruce_alpine, spruce_b, spruce_c, spruce_sapling, spruce_young |
| `models-v4/stations.glb` | bedroll, campfire, deathbag, furnace, generator, homesteadCore, lamp, loot, powerSwitch, recycler, secureCache, storage, workbench1, workbench2, workbench3 |
| `models-v4/understory.glb` | berry_bush, bilberry_a, bilberry_b, drygrass_a, drygrass_b, fern_a, fern_b, flax_a, flax_b, grass_a, grass_b, heather_a, heather_b, juniper, meadow_mix, meadow_white, reed_a, reed_b, shrub_hazel, shrub_oak, shrub_willow |
| `models-land/coastal_b.glb` | cliff_face_b, cliff_face_c, reef_a, sea_stack_b |
| `models-land/details_forest.glb` | cones_a, leaf_pile_a, leaf_pile_b, moss_clump_a, moss_clump_b, mushroom_a, mushroom_b, twigs_a, twigs_b, twigs_c |
| `models-land/details_meadow.glb` | alpine_cushion, flower_bell, flower_daisy, flower_gentian, flower_hawkbit, flower_poppy, flower_thrift |
| `models-land/details_shore.glb` | driftwood_a, driftwood_b, driftwood_c, kelp_a, kelp_b, shells_a |
| `models-land/details_stone.glb` | pebbles_a, pebbles_b, stones_a, stones_b, stones_c |
| `models-land/horizon.glb` | massif_dome, massif_escarp, massif_foothills, massif_horn, massif_twins, massif_wall |
| `models-v5/brownBear.glb` | brownBear |
| `models-v5/islandFox.glb` | islandFox |
| `models-v5/islandHare.glb` | islandHare |
| `models-v5/kits.glb` | bedroll, campfire, furnace, generator, homesteadCore, lamp, powerSwitch, storage, workbench1, workbench2, workbench3 |
| `models-v5/mountainGoat.glb` | mountainGoat |
| `models-v5/ore_hqmetal.glb` | node_hqmetal_a, node_hqmetal_b, node_hqmetal_c |
| `models-v5/ore_metal.glb` | node_metal_a, node_metal_b, node_metal_c |
| `models-v5/ore_stone.glb` | node_stone_a, node_stone_b, node_stone_c |
| `models-v5/ore_sulfur.glb` | node_sulfur_a, node_sulfur_b, node_sulfur_c |
| `models-v5/revolver.glb` | salvageRevolver |
| `models-v5/site_0.glb` | site0 |
| `models-v5/site_1.glb` | site1 |
| `models-v5/site_2.glb` | site2 |
| `models-v5/site_3.glb` | site3 |
| `models-v5/site_4.glb` | site4 |
| `models-v5/site_5.glb` | site5 |
| `models-v5/site_6.glb` | site6 |
| `models-v5/site_7.glb` | site7 |
