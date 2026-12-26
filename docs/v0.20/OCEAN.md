# The ocean of v0.20

World revision 13. State of the work packages O-A to O-H: [backlog](BACKLOG.md).

## Why a new revision

Measured on revision 12 with the seeds 42, 99, 1234, 4242, 731942 and 314159: 50.3 to 55.8 % of the 1664 m square is sea, about nine tenths of it 6 to 9 m deep, nowhere deeper than 9.2 m. No place is deep enough for a building under water. A deeper bed changes the ground, so it needs a revision of its own; islands of revision 12 and older are bit for bit the same as before (heights, height picture, normals, colours and surface weights of twelve islands compared).

## Bed

- The fine ground keeps its 1664 m and 500 squares. Where the old bed lay below −5 m it falls with the distance from the shore: shelf to about 60 m, slope to about 215 m, then the open bed with swells, sand and groups of rock. The land is the same as in revision 12.
- Round it lies a ring of coarse ground with squares of 16.6 m. The sea is 2463 m across (half 1231 m). Its edge meets the fine ground on one straight line, so no gap opens. The ring is drawn only for an eye under water, except for beaches that go on there.
- Deepest corner of the fine ground on the six seeds: −28.8 to −32.0 m. 224 to 359 places of 90 m each have at least 9 m of water.
- `IslandTerrain.heightAt` answers for the whole sea; `seaHalf` is its half size. Drawing, collisions, swimming, plants, fish, the map and saves all use these two.

## Under water

- Light of the waves on the bed fades with depth and is gone at night and in a storm. Red is lost on the way to the eye. The view is longer than in older worlds and gets shorter with depth and at night. No rain falls below the surface.
- Plants and animals follow from the seed: sea grass to about 11 m, kelp from 5 to 23 m, brown weed on stone, cold water coral, sponges, anemones, urchins, stars and shells. Rocks are solid near the diver. Squares of 8 m are worked out a few in a frame.
- New fish: bream, pollock and a harmless basking shark. They are only seen; what a rod catches has not changed.
- All shapes are own work, made in `src/rendering/sea/seaShapes.ts`. No outside models or pictures.

## Laboratories

- `src/world/labPlan.ts` is the one source for picture, solids, water, map and loot. One large laboratory (14 rooms, two floors, two pools) and two small ones (7 rooms, one pool) per island, always the same for a seed. Rooms are joined cell by cell; a plan with a room cut off, or with the switchboard behind the lock, is thrown away and the next number is tried, up to 40 times, then a fixed small plan is used. Sites are refused for depth, slope, shore, bridges, wrecks and distance, and the reasons are counted.
- The way in is the pool from below: swim up, climb the steps. The water inside keeps the level of the pool whatever the sea does, so rooms are dry. The bed is at least 4.7 m below the floor, because a diver swims upright under the skirt (1.9 m) of the pool.
- Without power only the blue pool lights and red emergency lamps burn. The switchboard in the pump room takes two wirings and one machine part. Then lamps, pumps and the reader run, and the reader opens the store to the access card, which the player keeps. Power and the open store are saved under `progression.labs`.
- Loot uses the containers of the island and their renewal: by game time and never near a player.
- Map: layer 0, a sign at every pool, rooms when zoomed in, and a card with the plan of each floor.
- Light is written into the shape: no new real lamps, no shadows. A laboratory is drawn within 95 m and solid within 62 m.
- No inhabitants: there is no way finding for them inside, and the brief asks for none without it.

### Diving gear

| Item | Worn on | What it does | Made from |
|---|---|---|---|
| Diving tank | back (new slot) | eight minutes of air, less when sprinting (x 1.4) | 3 sheet metal, 2 pipes, 2 gears, 2 leather; workbench II, Advanced Fabrication |
| Diving mask | head | fog of the water 34 % thinner | 1 glass pane, 2 leather, 1 cloth; workbench I, Field Workshop |
| Diving fins | feet | 35 % faster in water, 28 % slower on land | 2 tarps, 2 leather, 1 rope; workbench I, Field Workshop |

The air is the condition of the tank (`src/survival/diving.ts`), so it stays with the tank on the back, in the pack, on the ground and in the save. While the head is under water the tank empties and the lungs fill up; after it is empty the diver still has the whole breath of 42 seconds. Blows and use never destroy a tank. Warnings come at two minutes, at forty seconds and at the end; the HUD shows minutes and seconds.
Filling: in the inventory within 5 m of a workbench or repair bench for 1 fuel, or free at the switchboard of a laboratory with power. Neither the surface nor the pool fills it. All three can also lie in sunken chests; every laboratory has one by its pool. Worn things can now be taken off in the inventory, and the figure there shows the gear.

### What the references showed

Opened in the browser on 26 December 2026; text read in full or in the first 1500 to 5000 characters, one picture seen (the header of Going Deep: modules on legs on a dark bed, a submarine with a head lamp).

| Page | Taken as an idea |
| --- | --- |
| Facepunch, Going Deep | rooms made by rule, entry from a moon pool, map by floors, light falling below the pool, darker with depth |
| Facepunch, September Update 2021 | fewer but larger laboratories (6 to 3), no renewal with players near, a pool for a swimmer, a submarine must stop when left |
| Rustafied, The Rust Aquatic | submarine: rise and dive keys, sonar for pools |
| RustHelp, Underwater Lab | locked rooms behind cards; no recycler |
| Facepunch, Boat Vendor Update | kayak worked by strokes on either side |
| Facepunch wiki, Diving Tank | a tank is filled at a bench |

No name, model, picture, sound or number was copied.

## Boats and the submarine (O-E)

- Rules in `src/world/craft.ts` (pure, tested), seats, mooring, cargo and sounds in `src/app/CraftService.ts`, pictures in `src/rendering/craft/craftView.ts`.
- Landings are planned from the seed and checked for depth, obstacles and room to get out: 4 kayaks, 3 motor boats, 2 fast boats, 2 submarines; at most 18 craft. A place is filled again after 90 minutes without its boat, never near the player.
- Speeds: kayak 3, motor boat 7.6, fast boat 14.5, submarine 3.6 m/s. Without a paddle a kayak is slow. Motors start with the first push of the lever and stop when idle.
- Fuel 10, 12 and 10 cans; one can lasts 95, 42 and 150 s at full power. An empty submarine comes up by itself.
- Hulls wear by blows and slowly when left for more than three hours, never below 50 % by standing. At 0 % the pilot is put out and the cargo stays. Repair: hammer and wood or metal.
- Submarine: 42 m at most, sonar of 100 m with the real bed, laboratories, wrecks and craft. Below a pool the use key lets the guide bring it in.
- Saved: kind, place, heading, fuel, hull, cargo, mooring, lamps and who sits at the helm. After loading the motor stands.
- Known: rings of raindrops and splashes can show on the floor of an open boat.

## Bicycle and salt water (O-F)

- Rules in `src/world/bicycle.ts` (pure, tested), riding, bell and folding in `src/app/BikeService.ts`, picture in `src/rendering/craft/bikeView.ts`. Two to four bicycles stand by the roads of an island that has roads; at most 10.
- Pedals, standing up in them, brakes, slope and surface: a road rolls best, then track, grass, snow and sand. Measured in the game on seed 731942: 22 km/h on a road, 17 on grass. Solid things stop it, deep water puts the rider off, a brake holds on a slope.
- Made at workbench II after Material Refining: 4 metal pipes, 2 gears, 2 springs, leather, rope. A hammer folds it into the pack. The saddle, place and heading are saved.
- The map shows boats and bicycles the player has used.
- The sea is salt: an empty pouch can be filled, but not drunk. Boiling costs 2 wood and 24 seconds for one pouch, or 3 wood for two in the kitchen. Rivers, lakes and rain collectors are as before.

## Development Island: zones T, U and V

- T `road`: two bicycles at the causeway; asphalt, sand beside it, the hill and the road bridge of zone P.
- U `sea`: beach with one of each craft, filled up, a sign each; a chest with the diving gear, paddle, fuel, card and parts; a repair bench that fills tanks; a fire with salt water. Animals keep 55 m away.
- V `lab`: a real small laboratory with seven rooms, laid by the rules of the main island at one fixed place (floor 14.7 m below the surface, bed 19 to 21 m).
- Flying: J into the nearest laboratory and back to where the flight was, on every island that has one; N also shows the names of rooms, the pool as the way in, joints and card locks. In ordinary play there is no such way.

## Saves, start and frame time (O-G)

Every new game gets revision 13; a development or QA build can still make the island before it with `?world=12`. Saved games keep their island: a save of v0.19.0 opens with all of its 4,328 nodes in place, and 200 herbs and mushrooms are added. A save holds the revision, opened laboratories, boats with fuel and cargo, and gear, not plants or fish.

A game saved in the pool, in open water or at the surface opens there. A place inside a wall, a rock or under the bed leads to the floor beside the nearest pool or to the surface above.

What nobody can see from the menu is made 0.35 s after it appears: the bed as a picture and as a solid, plants, laboratories and boats. Starting a game waits for it. A game saved under water makes it at once. From land one mesh of the shallow bed is drawn instead of 24 tiles.

Measured on 2026-12-26 on the M5, High, seed 731942, headed Chrome with Metal, `scripts/performance` budget run, limits unchanged. The last build, runs in turn:

| | world 12, 2 runs | world 13, 4 runs | limit |
| --- | --- | --- | --- |
| menu ready, ms | 5293, 5323 | 5318, 5334, 5366, 5484 | 5500 |
| GPU p95, ms | 11.7 to 12.5 | 11.2 to 11.8 | 14.5 |
| draw calls | 526 to 527 | 532 to 533 | 550 |
| triangles | 2,598,826 to 2,598,828 | 2,598,976 to 2,599,251 | 2,600,000 |

The reserve is small in triangles and in the menu. Before the last changes three of the first seven runs of world 13 were over the menu limit (5525, 5767 and 6001 ms). The shape of the island is now worked out about 87 ms faster (384 to 297 ms in Node) with identical results: 54 islands, six seeds by nine kinds of world, compared byte for byte.

At sea, one run of `scripts/qa/rendering/sea-performance-qa.mjs` before those last changes to the start, time between frames asked for by the page and not frames shown on the display:

| place | p50 ms | p95 ms | p99 ms | GPU p95 ms | calls |
| --- | --- | --- | --- | --- | --- |
| boats at the coast | 3.7 | 5.2 | 5.5 | 8.1 | 247 |
| open water | 3.8 | 5.6 | 6.8 | 7.5 | 273 |
| outside a laboratory | 4.5 | 6.4 | 7.9 | 9.6 | 314 |
| sea bed | 3.5 | 5.5 | 6.3 | 11.6 | 112 |
| in a laboratory | 3.6 | 5.3 | 6.6 | 7.4 | 152 |
| fast boat | 4.1 | 6.9 | 7.7 | 8.4 | 169 |

The JavaScript heap went from 527 to 569 MB in that run. The first seconds on land have one frame of 100 to 118 ms in world 12 and 13 alike. Not measured: RTX 5060 and other seeds.

## Checks

- `tests/unit/world/lab-plan.test.ts`, `lab-walk.test.ts`: plans on six seeds; over the real solids everything can be reached on foot from the pool.
- `scripts/qa/world/lab-qa.mjs`: with keys in the running game, through the pool, every room, power, card, stairs, saving inside and out again.

- `tests/unit/world/sea-floor.test.ts`: land unchanged, no step at the seam, drawn, solid and asked heights agree, plants by depth.
- `scripts/qa/world/ocean-qa.mjs`: bed and rocks stop a diver beyond the old edge, the current at the end, a save made there opens there.
- `scripts/qa/visual/ocean-views.mjs`: pictures by day, at night and in a storm.
- `tests/unit/world/craft.test.ts`, `scripts/qa/world/craft-qa.mjs`: boats and submarine by keyboard. `scripts/qa/visual/craft-views.mjs`: wake, night, storm.
- `tests/unit/world/bicycle.test.ts`, `sea-water.test.ts`, `scripts/qa/world/bike-qa.mjs`: riding, surfaces, obstacle, folding, saving; salt water from the pouch to the fire.
- `scripts/qa/world/sea-saves-qa.mjs`: saves at seven places, right and wrong, on six seeds (one half of the places on each of the other five).
- `scripts/qa/world/sea-states-qa.mjs`: under, up and out by day, at night and in a storm; Continue at the first moment of the menu.
- `scripts/qa/world/island-sea-qa.mjs`: zones T, U and V, flight, marks, map, and the ride over the bridge.
