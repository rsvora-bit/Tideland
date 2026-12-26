# v0.20 by area

What works today, what changes, what stays, and how far it is. The stages and the full criteria of every ID (B1, E4, …) are in the [main plan](../V0.20.0-WORLD-SURVIVAL-OVERHAUL-PLAN.md); the order of the packages in the [backlog](BACKLOG.md).

**done** = in the game on this branch and tested · **in progress** = begun, not in the game or not tested · **planned** = not begun · **put off** = will not come now, with the reason. Nothing is approved by Roman until it says so.

## Building

**State: done**

**Today.** Six pieces (foundation, wall, doorway, floor, roof, door) in wood, stone and metal, damage, repair and upgrade with the hammer, homestead beacon and door locks.

| Change | State |
| --- | --- |
| B1 spatial index, B2 drawing in batches: a base of 400 pieces adds 36 draw calls (limit 60) | done |
| B3 support, B4 collapse from the top with a warning, contents drop | done |
| B5 triangles, B6 half and low walls, windows with shutters, B7 stairs, ramp, hatch, frame (in place of the pillar), B9 foundation on piles | done |
| B8 every refusal names its reason in both languages; foundations on piles stand in for height steps on slopes | done, with that change |
| B10 demolition gives half of the cost back for 30 minutes of play after placing, less for damage, never the upgrade; later a piece can still be taken down, for nothing | done |

- **Reworked:** drawing and searching of pieces, the ghost, removal.
- **Kept:** IDs, sizes and sockets of the six pieces, prices, bases of old saves.
- **Files:** `src/building/rules.ts`, `src/building/grades.ts`, `src/building/StructureRenderer.ts`, `src/building/HammerMenu.ts`, `src/save/storage.ts`.
- **Needs, order:** none for B1; B1 → B2 → B3 → B4, then the pieces.
- **Done when:** placement check under 1 ms and at most 60 more draw calls at 400 pieces; no old base loses a piece.
- **Tests and pictures:** unit and random tests against the full search, `test:raiding`, `test:door-lock`, a 400-piece save; pictures of each piece in three grades.

## Life in the base

**State: in progress**

**Today.** Bedroll as respawn point, chests with 18 and 36 slots, claim and alarm, cold and wet as danger.

| Change | State |
| --- | --- |
| H1 shelter: roof and share of closed sides, H2 warmth and dryness by it | done |
| H3 rain heard through wood, stone or metal | done |
| H4 names of beacons and chests, overview of a base | done |
| H5 stack and sort in chests | done |
| H6 chest locks: put off, nobody but the player opens a chest, so a lock would do nothing | put off |
| H7 optional upkeep, a switch in the settings, off by default | done |

- **Reworked:** how cold and wet are counted.
- **Kept:** chests, slots and claims of old saves; no forced upkeep.
- **Files:** `src/survival/security.ts`, `src/survival/hazards.ts`, `src/survival/stations.ts`, `src/inventory/inventory.ts`.
- **Needs, order:** H1 needs B1; H2 needs H1 and the camp stove; H6 needs H4.
- **Done when:** open, roofed and closed places differ; 10,000 random moves lose or double nothing.
- **Tests and pictures:** unit tests, `test:base-security`, `test:hazard`; both languages at 1280 px.

## Items and the Gemini catalogue

**State: in progress**

**Today.** 61 items with names in two languages, icons, models and use. All 150 Gemini lines compared: 59 in the game, 34 for v0.20, 57 later.

| Change | State |
| --- | --- |
| comparison and mapping to our ItemIds | done |
| 46 of 47 new items: materials, food, tools, clothing, stations | done |
| the 47th, `chestLock`, put off to a later version: nobody but the player opens a chest (see H6); its icon and model are ready | put off |
| changes of function for reworked items: each of the 32 with its state in the [catalogue](ITEM-CATALOGUE.md) | done; lock of the large chest put off |

- **Reworked:** 32 of 61 items in look or function.
- **Kept:** every ItemId, 29 approved items, recipes and their IDs.
- **Files:** `src/core/types.ts`, `src/items/definitions.ts`, `src/items/localization.ts`, `src/config/gameplay.ts`, `src/combat/equipment.ts`, `src/combat/durability.ts`.
- **Needs, order:** models first, then materials, then what is made from them.
- **Done when:** `item-catalog.mjs --check` passes; each item has a source and a real use.
- **Tests and pictures:** unit tests of source, use, save and load; catalogue check; contact sheets.

## Models and icons

**State: in progress**

**Today.** Models v4 to v6 for items, stations and containers; workbenches I to III approved.

| Change | State |
| --- | --- |
| 52 item models: new and reworked | done |
| 13 station models, except the chest lock | done |
| icons taken from the same models, icon-only variants of lamp, bow, spear and arrow | done |
| hand models | done |
| 12 building pieces in three grades, five containers | done |
| vehicles and new places | planned |
| approval of the looks by Roman (items, building, places, lakes and rivers), 2026-12-25 | done |

- **Reworked:** 18 weak models and 4 weak icons.
- **Kept:** workbenches I to III, field kitchen, reinforced chest, the 29 approved items; older files stay in the repository.
- **Files:** `tools/world-art/build_props.py`, `tools/world-art/build_stations_v6.py`, `src/rendering/envArt/modelsV6.ts`, `src/rendering/envArt/heldItemsV4.ts`, `src/rendering/envArt/worldArtCatalog.ts`.
- **Needs, order:** none; the loader before anything is seen in the game.
- **Done when:** readable at 48 px; three levels of detail; new packs at most 12 MB; same thing in the inventory, hand and on the ground.
- **Tests and pictures:** contact sheets, pictures in the game, `verify:world-art-production-assets`, `item-icon-assets.test.ts`.

## Textures and materials

**State: in progress**

**Today.** Shared surface families for wood, metal, cloth, leather and stone; wet and rust response; one library for all models.

| Change | State |
| --- | --- |
| `glass` slot and brighter enamel for v7 models | done |
| G1 sky, clouds and sun reflected in bare metal of tools, stations, walls and samples; rough sheets see a blurred sky | done, look not approved yet |
| G8 wet and dry pairs: wood and stone keep about two thirds of their light after rain, metal shines; models with packed textures did not get wet at all in v0.19 | done |

- **Reworked:** how metal and glass reflect.
- **Kept:** texture families, their sizes and their licences; no new downloads without permission.
- **Files:** `src/rendering/materials.ts`, `src/rendering/envArt/worldArtMaterials.ts`, `src/rendering/envArt/v4SurfaceLibrary.ts`, `src/rendering/skyReflection.ts`, `src/rendering/materialSamples.ts`.
- **Needs, order:** G2 savings before G1 becomes a default.
- **Done when:** reflection under 0.3 ms GPU p95 on the M5; no black metal samples.
- **Tests and pictures:** Material QA, samples on the Development Island by day, night and rain.

## Crafting and research

**State: in progress**

**Today.** 11 research nodes in three levels, search, zoom, prices, links and missing materials; queue of five.

| Change | State |
| --- | --- |
| three new nodes: Field Workshop, Material Refining, Renewable Power | done |
| recipes of the new items | done |
| T2 filter of what can be made now, T3 pinned goal, T4 chains, T5 where a thing is used, T7 whole way to a node | done |
| T6 stations in the crafting list: the nearest of each kind opens with a click, distant ones show metres (`test:station-switch`) | done, look not approved yet |
| T8 research tree without a mouse: arrows walk from box to box, Enter chooses, a second Enter goes to the button (`test:tech-tree-keyboard`) | done |
| T1 research in the tree, making in the list, a station on its own screen; the list starts with what a new player needs and says whether a recipe waits for a bench or for research (`test:recipe-list`) | done |

- **Reworked:** the list of recipes and the way to it from the inventory.
- **Kept:** existing nodes, recipes, prices and running queues.
- **Files:** `src/crafting/recipes.ts`, `src/crafting/techTree.ts`, `src/crafting/techTreeLayout.ts`, `src/crafting/TechTreeUI.ts`, `src/crafting/craftingGuidance.ts`.
- **Needs, order:** after the items; T2 and T3 may start alone.
- **Done when:** no chain gives more than it costs; first half hour within 15 % of v0.19.
- **Tests and pictures:** `tech-tree.test.ts`, `progression-reach.test.ts`, `test:tech-tree`, `test:first-half-hour`; 1280, 1920 and 2560 px.

## Stations and electricity

**State: in progress**

**Today.** Field processor, field kitchen, recycler, campfire, three workbenches, generator, switch, lamp and beacon.

| Change | State |
| --- | --- |
| processor also makes charcoal, sulfur and high quality metal | done |
| repair bench, drying rack, large processor, camp stove, field bed, rain collector | done |
| E1, E2 wind, sun, battery, wall lamp | done |
| ladder, sign, fur rug | done |
| fuel cans in the generator | done |
| E3 range and links drawn while placing | done |
| E3 two real lights, always at the nearest lamps, with a soft change | done |

- **Reworked:** the power network and the recipe rules of the processor.
- **Kept:** station kinds, slots and jobs of old saves; the old generator, switch and lamp.
- **Files:** `src/survival/stations.ts`, `src/survival/cooking.ts`, `src/survival/StationUI.ts`, `src/survival/StationRenderer.ts`, `src/simulation/GameSimulation.ts`.
- **Needs, order:** models and materials first; E1 before E2.
- **Done when:** saving in the middle of work changes nothing; a battery keeps its charge.
- **Tests and pictures:** unit tests of every recipe and job, `test:power`, `test:cooking`, `test:salvage`; each station pictured idle and working.

## Loot and places

**State: in progress**

**Today.** Two barrels, junk heap, food crate and bag with renewal; seven abandoned places and eight landmarks.

| Change | State |
| --- | --- |
| new materials and food in existing containers | done |
| red barrel, large crate, tool chest, medical case, sunken chest; new islands only | done |
| L5 garage, boat shed and field clinic on new islands: loot, notes, sealed cases, reached on foot | done |
| L6 two sunken fishing boats with a crate, a sealed case and a sunken chest | done |
| single abandoned vehicles between the places | planned; a pickup stands at the garage and a van at the clinic |

- **Reworked:** tables of contents.
- **Kept:** places and emptied containers of old saves; no reroll by loading.
- **Files:** `src/survival/containers.ts`, `src/survival/economy.ts`, `src/rendering/lootContainers.ts`, `src/world/outposts.ts`, `src/world/landmarkSites.ts`.
- **Needs, order:** items first; new places only with a new world revision.
- **Done when:** an hour of looting gives at most 1.5 times the scrap of v0.19; 20 seeds without a collision.
- **Tests and pictures:** `test:containers-cooking`, `test:outposts`, simulation of 200 worlds; seeds seen from above.

## World

**State: in progress**

**Today.** World revision 11 for new games: lakes, rivers, relief, coast, roads, arches, crags, biomes, 3,800 trees.

| Change | State |
| --- | --- |
| L3 ore comes back out of sight, never near a base | done |
| L4 density by biome measured on three islands, table below | done |
| L8 river and lake: prototype on the Development Island, yard N | done |
| Lakes and rivers on new islands: beds, banks, drinking, swimming, sound, map; older islands stay as they are | done |

**Things to gather per hectare of each biome** (seeds 731942 / 4021 / 88, `scripts/qa/world/density-by-biome.mjs`, new worlds of v0.20):

| Biome | Hectares | Trees | Stone | Metal | Sulfur | Fiber | Berries |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Forest | 50 / 47 / 45 | 49 / 52 / 52 | 0.5 / 0.6 / 0.6 | 0.6 / 0.4 / 0.2 | 0.2 / 0.2 / 0.2 | 1.0 / 1.0 / 1.0 | 0.9 / 1.1 / 1.2 |
| Grassland | 34 / 37 / 42 | 23 / 24 / 26 | 0.7 / 1.0 / 0.8 | 0.5 / 0.3 / 0.6 | 0.3 / 0.3 / 0.3 | 0.5 / 1.0 / 0.9 | 0.9 / 0.9 / 0.7 |
| Coast | 17 / 16 / 13 | 6 / 8 / 10 | 0.4 / 0.5 / 0.5 | 0.3 / 0.2 / 0.2 | 0.1 / 0.1 / 0.2 | 0.5 / 0.4 / 0.2 | 0.7 / 0.4 / 0.6 |
| Snow | 9 / 11 / 11 | 10 / 18 / 11 | 2.6 / 1.2 / 1.4 | 0.8 / 0.9 / 0.8 | 0.2 / 0.8 / 0.6 | 0.0 / 0.4 / 0.1 | 0.1 / 0.2 / 0.0 |
| Arid | 9 / 12 / 10 | 15 / 11 / 21 | 0.5 / 1.0 / 1.3 | 0.8 / 0.8 / 1.0 | 0.4 / 0.3 / 0.4 | 0.9 / 0.8 / 1.6 | 1.0 / 0.8 / 1.0 |
| Marsh | 5 / 1 / 0 | 60 / 49 / – | 0.4 / 0.7 / – | 0.2 / 0.7 / – | 0.4 / 0.7 / – | 0.7 / 0.0 / – | 1.1 / 0.7 / – |

On the first island the middle walk in a straight line is 6 to 21 m to a tree, 28 to 94 m to stone, 37 to 88 m to metal, 100 to 224 m to sulfur and 133 to 234 m to high quality ore. Wood belongs to the forest, stone and metal to the heights; no biome is empty of everything. Nothing had to be moved.

- **Reworked:** renewal of ore.
- **Kept:** shape of every saved island.
- **Files:** `src/terrain/island.ts`, `src/terrain/relief.ts`, `src/terrain/roads.ts`, `src/world/landforms.ts`, `src/survival/renewal.ts`.
- **Needs, order:** L3 after L2; L8 only on the Development Island.
- **Done when:** a region never has more ore than at the start; old seeds give the same land.
- **Tests and pictures:** `test:world`, `test:solid-world`; three seeds from fixed cameras.

## Vegetation

**State: in progress**

**Today.** Trees, undergrowth and grass by biome, wind, falling leaves, plants that come back.

| Change | State |
| --- | --- |
| L1, L2 growth of trees: sapling, young, grown | done |
| herbs and mushrooms to pick | done |
| V1 grass, herbs and bushes drawn further, planned ahead of the player, with smooth sizes and blended detail levels | done, speed in the [report](reports/VEGETATION-DISTANCE.md) |
| V2 setting Vegetation Distance: Low, Medium, High, Ultra | done |
| G7 one wind direction for all plants (a gust used to bend each plant its own way), small ones quiver, big ones sway slowly | done, look not approved yet |
| G7 distant trees move in the wind: every level of detail uses the same moving crown | done |

- **Reworked:** felled trees, which never come back today; how grass, herbs and bushes come into view.
- **Kept:** species, places and look of approved plants; every plant stands where it stood, so saves and seeds agree; tree distances of all profiles.
- **Files:** `src/world/woods.ts`, `src/rendering/environment.ts`, `src/rendering/nearGrass.ts`, `src/rendering/vegetationDistance.ts`, `src/config/vegetationDistance.ts`, `src/rendering/nature/groundCover.ts`, `src/rendering/envArt/v4TreeAdapters.ts`, `src/survival/renewal.ts`.
- **Needs, order:** L2 needs B1; G7 after G2.
- **Done when:** 0 trees inside a claim after 20 simulated hours; save grows under 5 MB after 1,000 fellings; no bush or tuft appears at full size in front of a sprinting player; no profile over its limit.
- **Tests and pictures:** unit tests of growth, `test:living-nature`, `test:tree-culling`, `vegetation-distance.test.ts`, `scripts/qa/rendering/vegetation-distance-qa.mjs`; pictures of each stage of growth, clips of a sprint before and after.

## Animals

**State: in progress**

**Today.** Deer, boar, hare, fox, goat, bear, birds, small animals, scavengers and guards.

| Change | State |
| --- | --- |
| animal fat; more yield with the hunting knife | done |
| L7 fish: schools of sprat, mackerel and cod around a swimmer, 72 at most in one draw call; no fishing yet | done, look not approved yet |

- **Reworked:** what an animal gives.
- **Kept:** behaviour, bodies and hits.
- **Files:** `src/combat/wildlife.ts`, `src/world/birdLife.ts`, `src/world/critterLife.ts`.
- **Needs, order:** fat with the materials; L7 after L6.
- **Done when:** fish take at most 0.5 ms of processor time on the M5.
- **Tests and pictures:** `test:deer`, `test:critters`, `test:scavenger`.

## Graphics and weather

**State: in progress**

**Today.** Four shader styles, time of day, storms, wet ground, puddles, water with foam, four profiles.

| Change | State |
| --- | --- |
| G11 sky after the ground; same picture in six fixed views; saves 0.15 to 0.30 ms of an 8.1 to 8.7 ms frame on the M5 | done |
| G3 darker closed rooms | done |
| G2 one screen pass less, crates and barrels drawn together, ground in tiles: 550 to 442 draw calls, GPU p50 11.6 to 10.3 ms on the M5 ([report](reports/DRAWING-COST.md)) | done |
| G4 soft edge of the sea: wet sand seen through shallow water, light on the bottom, foam and low waves running in | done, look not approved yet |
| G6 soft smoke that leaves through the flue, goes with the wind and is lit by the fire at night | done, look not approved yet |
| G13 fourth shader style Ultra Atmosphere by Antigravity: light, sky, forest, sea, fresh water, wet ground ([report](reports/ULTRA-ATMOSPHERE.md)); integration approved | done |
| X1 sea, rivers and lakes with their own levels, smooth banks and mouths ([report](reports/WATER.md)) | done, look not approved yet |
| G5 weather gathers pace for five seconds; 18 changes by day and night without a jump (at most 7 of 255 in a quarter of a second) | done |

- **Reworked:** order of drawing and the post pass.
- **Kept:** Original as the default, the older two styles, all profiles and their limits.
- **Files:** `src/rendering/WorldPostFX.ts`, `src/rendering/shaderStyle.ts`, `src/world/oceanSurface.ts`, `src/world/atmosphere.ts`, `src/survival/Weather.ts`.
- **Needs, order:** G2 before every new effect.
- **Done when:** forest GPU p95 lower than in v0.19 before anything is added; no visible jump.
- **Tests and pictures:** `test:performance`, `test:weather-water`; fixed cameras by day, night and rain; `shader-style-qa`, `shader-style-cost`.

## Sound

**State: in progress**

**Today.** Positional sound, steps by surface, tools, weather, animals and stations.

| Change | State |
| --- | --- |
| sounds of the new stations | done |
| H3 rain on wood, stone and metal | done |
| new tools and food use existing families | done |

- **Reworked:** rain under a roof.
- **Kept:** levels, the synthetic sources and the existing cues.
- **Files:** `src/audio/cues.ts`, `src/audio/worldAudio.ts`, `src/audio/synth.ts`, `src/audio/spatial.ts`.
- **Needs, order:** with the stations; H3 after H1.
- **Done when:** each station is heard at its place and stops with it.
- **Tests and pictures:** `scripts/audio-catalog.mjs`, audio unit tests, listening by Roman.

## Animations

**State: in progress**

**Today.** First-person arms with a clip set for each group of items, swimming, waking, tools and firearms.

| Change | State |
| --- | --- |
| hand poses of the new items in the approved clips | done |
| wind rotor, needle of the battery, grindstone | done |
| G9 doors, shutters and hatches turn; the way is free at once | done |
| G9 lids of chests and crates open; the chest window follows after about 0.3 s and an emptied crate stays open ([rules](CAMP-EXTRAS.md)) | done |

- **Reworked:** nothing approved.
- **Kept:** skeleton, clips and timing of all approved tools.
- **Files:** `src/rendering/viewmodel/ViewmodelRig.ts`, `src/rendering/viewmodel/ViewmodelAnimator.ts`, `src/rendering/envArt/heldToolsV4.ts`, `src/rendering/HeldItem.ts`.
- **Needs, order:** after the models.
- **Done when:** no fingers through an item; an action never waits for its animation.
- **Tests and pictures:** `v4-grips.test.ts`; pictures of each new item in the hand.

## Transport

**State: in progress**

**Today.** Published islands have dirt paths. Every new game of this branch has the network below. [Report](reports/TRANSPORT.md).

| Change | State |
| --- | --- |
| X2 one plan of roads, railway and metro for each seed, checked on 12 islands | done, caves included; new places still to be planned with it |
| X3 roads, bridges, signposts, poles, wrecks | in progress: built and walked, frame time not measured |
| X4 railway, two metro stations, work train | in progress: built, walked and driven by scripts, frame time not measured, not played by Roman |
| X5 caves and mine shafts: up to two of each | in progress: built, walked in and out on five islands, frame time not measured |

## Map

**State: in progress**

**Today.** Relief map with layers, own markers, compass and waypoint.

| Change | State |
| --- | --- |
| named bases with their claim (H4) | done |
| places seen through binoculars | put off: every place is on the map from the start |
| the four new places | done |

- **Reworked:** nothing.
- **Kept:** layers, saved markers and controls.
- **Files:** `src/ui/v19/MapView.ts`, `src/ui/v19/MapPainter.ts`, `src/ui/v19/mapRaster.ts`, `src/survival/mapMarkers.ts`.
- **Needs, order:** H4 and the binoculars first.
- **Done when:** markers survive save and load; no hidden place is revealed.
- **Tests and pictures:** `test:map`; both languages at three widths.

## Interface

**State: in progress**

**Today.** New menu, inventory, stations, settings with search, both languages.

| Change | State |
| --- | --- |
| screens of the new stations | done |
| H5 sorting, base overview, pinned goal | done |
| G10 frame counter beside the compass: no overlap at 1024, 1280, 1920 and 2560 px | done |

- **Reworked:** place of the frame counter at 1280 px.
- **Kept:** the approved look of v0.19.
- **Files:** `src/ui/UI.ts`, `src/ui/v19/UiV19.ts`, `src/ui/v19/PanelsV19.ts`, `src/ui/i18n.ts`.
- **Needs, order:** with each function.
- **Done when:** no text cut or overlapped at 1280, 1920 and 2560 px in both languages.
- **Tests and pictures:** `test:interface20`, `test:menu-fps`, `test:menu-settings`.

## Ocean

**State: done, waits for Roman's play test**

**Today.** Every new game has a deep sea around the island (world revision 13); older saves keep theirs. Rules, numbers and checks: [OCEAN](OCEAN.md).

| Change | State |
| --- | --- |
| sea bed, plants, fish, light under water | done; coastal wrecks and light shafts not decided |
| underwater laboratories with a pool as the way in | done |
| diving tank, mask and fins | done |
| kayak, motor boat, fast boat, submarine, bicycle | done; sounds not judged by ear |
| salt water that has to be boiled | done |
| foam in a storm lies in streaks on the waves | done, look waits for approval |
| frame time | measured on the M5; RTX 5060 not measured |

## Development Island

**State: in progress**

**Today.** Separate yards for materials, plants, tools, buildings and water, and a map with travel.

| Change | State |
| --- | --- |
| yard M with all new items and stations | done |
| new building pieces in three materials, yard M | done |
| river and lake prototype | done, yard N |
| transport land: roads, bridges, railway, metro, every train, powered places, air drop | done, zones O to S |

- **Reworked:** nothing.
- **Kept:** existing zones, their places and their tests.
- **Files:** `src/world/developmentIsland.ts`, `src/rendering/developmentYards.ts`, `src/ui/developmentPanel.ts`.
- **Needs, order:** grows with each batch.
- **Done when:** every new model stands there and has its collisions.
- **Tests and pictures:** `test:development-yards`, `test:development-island`; watch the time of the software runs.

## Performance

**State: in progress**

**Today.** Budgets by profile, GPU and processor time, benchmarks of 6, 14 and 31 scenes and an own choice.

| Change | State |
| --- | --- |
| write down v0.19.0 on the RTX 5060 | planned |
| 400-piece base as a scene: 623 extra draw calls before, 20 now (limit 60); placement check 0.11 ms ([report](reports/DRAWING-COST.md)) | done |
| G2 draw calls and ground, in the forest too ([report](reports/DRAWING-COST.md)) | done |
| G11 saving of the sky order alone: 0.15 to 0.30 ms on the M5 | done |
| menu ready within 5.5 s on the M5: 4.75 to 4.92 s in three runs, 5.54 s once right after the test suites; on the edge | in progress |

- **Reworked:** drawing of bases and forest.
- **Kept:** limits of all profiles; 14.5 ms for High on the M5 stays preliminary.
- **Files:** `src/benchmark/performanceBudget.js`, `src/benchmark/routes.ts`, `src/rendering/unifiedEnvironmentAssets.ts`, `scripts/check-performance-budget.mjs`.
- **Needs, order:** measured before and after each batch that is seen in the world.
- **Done when:** no profile over its limit; Mac and Windows reported apart; software drawing is not a benchmark.
- **Tests and pictures:** `test:performance`, `test:benchmark`, `test:frame-measure`, Windows played by Roman.

## Saves

**State: in progress**

**Today.** Saves from v0.7.7 on; five slots; checked before loading.

| Change | State |
| --- | --- |
| optional fields for water, charge, names, goal and loot edition | done |
| growth over 200 days measured, two faults fixed, limits written down | done |

- **Reworked:** nothing.
- **Kept:** every old field and its meaning.
- **Files:** `src/save/storage.ts`, `src/survival/stations.ts`, `src/survival/progression.ts`.
- **Needs, order:** with each new state.
- **Done when:** load, save and load again gives the same state; copies of old saves open.
- **Tests and pictures:** unit tests of old and damaged saves.
