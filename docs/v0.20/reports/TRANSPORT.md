# Roads, railway and metro

Stage 8 of the [v0.20 plan](../../V0.20.0-WORLD-SURVIVAL-OVERHAUL-PLAN.md), items X2–X4. Written while the work goes on.

## How to see it

Islands with roads are world revision 12. Every new game of this branch gets one (owner's decision, 2026-12-25). The published v0.19.0 does not have it. Saves keep the revision they were made with. A development or QA build makes the island before it with `?world=11` in the address.

Cost against the island before it, both seed 731942, 1280×720, High, Apple M5, Metal, measured alone with `world-performance-qa.mjs`:

| | limit | revision 11 | revision 12 |
| --- | --- | --- | --- |
| GPU p95 | 14.5 ms | 11.3 ms | 11.6 ms |
| draw calls | 550 | 472 | 527 |
| triangles | 2,600,000 | 2,445,436 | 2,598,931 |
| menu ready | 5500 ms | 4524 ms | 5287 ms |

Since the rock of the caves is worked out in a worker (`caveSkins.ts`; without workers the same code runs on the main thread), two runs in a row needed 5271 and 5287 ms, with GPU p95 11.46 and 11.52 ms, 526 and 527 calls, 2,598,832 and 2,598,987 triangles. The reserve in triangles stays thin. Before that the start was at the limit: 5636 ms in one run, and of the three runs before it of the new island two passed (5442 and 5432 ms) and one, slower in every step at once, needed 5743 ms. Before the work of 2026-12-25 it was 967 calls, 2,695,276 triangles and 6100 ms.

Known limits of the ground: on seed 15 the platform of the first stop ends at a steep river bank on one side; the way off is the other side.

## One plan for the island

`src/world/transport.ts` plans everything from the land and the seed, before anything is built.

- The railway is one closed line with four stops. The first part runs over ground, the other three parts are the metro. Up to 60 layouts are tried and the one with the fewest faults stays: platforms off the ground, tight curves, long viaducts, thin cover, a place closer than 24 m, rails near the sea, a tunnel mouth beside a platform or under a cliff.
- Roads: a ring between the large places as far as the shape of the island allows, side roads to the small ones, a dirt track into every yard. Slope is at most 15 %, on tracks 24 %.
- The ground is graded to the roads, never the other way round. Rivers keep their beds; roads cross them on bridges.

![Roads](../../screenshots/v0.20/roads.webp)

## Roads: what is built

Asphalt with cracks, patches, holes and worn paint belongs to the ground shader, so it cannot flicker against the ground. Bridges of concrete on main roads and of planks on side roads, culverts, guard rails above drops and water, a signpost at every fork with the nearest place that way in Czech or English, poles with three wires and some transformers, wrecks of cars, vans and pickups, tyres, pallets, appliances and scrap heaps. All models are made in `src/rendering/transport/` from plain shapes; no outside models, names or logos. None of them gives loot, so the economy is unchanged; barrels and crates stand beside the verge.

## Railway and metro: what is built

![Railway](../../screenshots/v0.20/railway.webp)

- Track on ballast, viaducts, a passing track with two sets of points, signals, barriers at road crossings, tunnel mouths. Two stops in the open with a platform and shelter, two below the ground with a hall, a staircase under a house, benches, name boards and three things to search each.
- The ground is really open at the mouths and stairs. Below it the sun, fog and sea are off; light is baked from the lamps into the shape, the lamp of the train is the only moving light. Animals do not reach a player below, dropped things and the pack of a dead player stay on the floor, nothing can be built there.
- The train: a small diesel engine and an open wagon. Climb the ladder, take the desk, W and S set the power, space brakes, H sounds the horn. It burns fuel cans, slows for curves and closed points, comes to a stop when nobody drives, and knocks people aside: it hurts, but nobody ends up under it. Place, fuel and points are saved. After loading it stands still.
- The rules of the train are in `src/world/train.ts` without any picture or physics; `RailService` joins them with the game.

## Light and air of the metro

`src/rendering/transport/undergroundAir.ts` and `underMaterial.ts`. No new real lights: the light of the lamps is baked into the corners of the shapes when the island is built. A second value per corner holds what changes: tubes that falter and the share of daylight, which follows the hour and the storm. Glints in puddles and on damp walls come from the four nearest lamps that burn. Sky reflections are off below the ground. The shown depth follows the real one with a delay, so the picture and the sound change over a second or two on the stairs; after a jump of more than 20 m it changes at once.

Sound: `buzz` at the two nearest tubes, `deep` as the hum far away, drips, and an echo on effects and loops that grows with depth. All are synthesised here. Nobody has judged them by ear.

## Caves and old mines

![Caves](../../screenshots/v0.20/caves.webp)

- `src/world/caves.ts` looks for steep hillsides after roads, rails and yards are done. A passage is kept only if there are 2 m of rock above it past the entrance, its floor lies 2 m above the sea, and it stays clear of rivers, lakes, rails, stairs of the metro and the ground of every place. All twelve islands looked at got four: two mines, two caves.
- The rock is worked out as a field and turned into one skin, so side passages open without seams. The same triangles are the collision. A lump of rock covers the place where the ground is cut open.
- Each has a lit chamber with a chest, one or two dark side passages, ore that can be mined, and a crate. A blind gallery of a mine is closed with crossed boards. The map shows the entrances.
- The rules of the metro hold here too: no building, things and packs stay on the floor, animals stay out.

## Faults found

Three faults were found by walking and are fixed: the line ran through an abandoned place, came out of a tunnel on the beach, and slopes covered the rails at some mouths. The player also stuck to the floor of a vehicle with a kinematic body, so vehicles are fixed bodies set in place each step.

## Checks

| Check | Islands | Result |
| --- | --- | --- |
| `tests/unit/world/transport.test.ts`: same plan every time, one network, slopes, dry, above rivers, tunnel cover, map layers, not in the published game | 731942, 4242, 42, 1 | 25/25 |
| `scripts/qa/world/transport-qa.mjs`: every road walked with real physics, bridges included | 731942 (6331 m), 1 (5726 m), 4242 (6028 m), 42 (5527 m) | pass |
| `tests/unit/world/train.test.ts`: power, brake, points, signals, fuel, saves | – | 10/10 |
| `train-qa.mjs walk`: down and up every staircase, over every platform, the whole line on foot | 731942, 1, 4242, 42 on the final plan; 14, 1234 one step earlier | pass |
| `train-qa.mjs ride`: ladder, driving once round the island, brake, walking in the cab, standing on the moving wagon (0.000 m) | 731942, 42 | 10/10 each |
| `train-qa.mjs save`: leave on the moving train in a tunnel and on a metro platform, come back | 731942 | 8/8 |
| `same-world.mjs`: revision 11 islands before and after | 731942, 88 | identical |
| `map-qa.mjs` | – | 32/32 |
| `tests/unit/world/caves.test.ts`: cover, sea, rivers, rails, places, ore on open floor, closed skin | 731942, 42 | 8/8 |
| `caves-qa.mjs walk`: every passage in and out; ore on the floor | 731942, 1, 12, 42, 4242 | pass |
| `caves-qa.mjs save`: leave inside a mine, come back to the same floor | 731942 | pass |

Not measured yet: frame time and memory with roads and railway, and nobody has judged the sounds by ear. Known limits: curves are as tight as 17–20 m on some islands (the train slows there), stairs only, no lift, and on seed 15, one of twelve plans looked at, the open line comes down to 1.4 m above the sea. The road picture is 2048² with four channels (16 MB) instead of one.

## Closed walls and rivers (X15, X20)

Roman saw the underside of the map at stops and beside the line, and a river in the air.

- **Causes.** The ground lost whole triangles of 3 m round every hole. The lining ran one piece too far at two of four mouths, ends of platforms and viaducts had no face, the passage to the stairs missed the curved hall, and tunnels of 8 m had two mouths in each other's way.
- **Repairs.** The ground is cut exactly along the edge of a hole, and the cut edge has its own collision. Mouths got a deeper block that follows the line. Tunnels shorter than 28 m are open cuttings. Edges of the water sheet dip into a bank that lies lower than the water.
- **Check.** `scripts/qa/world/closed-qa.mjs` looks in all directions from 450 to 686 places on each island: from the track, the cab, platforms, stairs and round every mouth. It counts surfaces seen from behind and views into nothing. Islands 731942, 4242, 42, 99 and 1234 pass on the final state; 15 and 7 passed before the last change of the mouths. The limits are 0.4 and 0.15 thousandths of the sphere, and a turned surface with a closed one less than a metre behind it does not count. Before the repair 417 of 582 places failed on 731942.
- **Walked and driven.** All seven ways on 731942 and 4242, the ride round 731942 (10 checks, before the last change of the mouths) and saving on the way (8 checks).
- **Not measured:** frame time.

## New trains and cabs (X21, X22, X16)

The first train of boxes is gone. A set is now a list of vehicles, each with its own number, load, fuel and direction.

- **Vehicles.** Underground, open and covered workcart, heavy locomotive; flat, metal ore, sulfur, charcoal, fuel tank, loot and service wagon. Original Blender models with three details, bogies that turn in curves and wheels that roll. Every island starts with sets of them on its passing track.
- **Cab.** The driver stands at the desk with the real height of the cab. Glass is a clear pane without depth, with a little dirt and fine drops in the rain. The key line above the window is all that is left of the old panel, and the belt is hidden while driving.
- **Instruments.** Speedometer, fuel gauge, display with speed, step (three ahead, neutral, three back), brake, obstacle, mass and number of vehicles, lamps for engine, lights, brake and caution. Levers, needles, horn button and light switch move. All values come from the simulation of the same step.
- **Coupling.** E at the coupling releases a standing set, a slow approach (under 2.2 m/s) joins it. Order, load, fuel and points are saved; trains of older test worlds are converted.

| Check | Island | Result |
| --- | --- | --- |
| `tests/unit/world/train.test.ts` | – | 19/19 |
| `train-qa.mjs ride`: ladder, all steps on the keys, lamps, one round (2122 m, 204 s, top 43 km/h, 1.7 cans), brake, wagon | 731942 | 13/13 |
| `train-qa.mjs couple` | 731942 | 5/5 |
| `train-qa.mjs save` | 731942 | 9/9 |
| `train-qa.mjs walk` | 731942 | 7 ways |
| `train-look.mjs`: all vehicles outside, four cabs by day, night and rain | 731942 | looked at by eye |

## Freight, sounds and lamps (X23, X24, X25, X19)

- **Freight.** E at a stopped wagon opens its window: goods in stacks go between pack and wagon, up to the room of the wagon and the pack. Things that wear stay out, because a wagon counts pieces and would renew them. Logs, stones, pipes and crates stand on the vehicles, with solid bodies; heaps and the float of the tank follow the load. A full wagon weighs 16 t more. The engine can take fuel from a tank wagon of its own train.
- **Engines.** Real CC0 recordings: idle and full load, one pair for small carts and one for the heavy locomotive, and an engine running up at the start. The lever fades between them, speed and power raise the pitch a little. The first, synthetic set was rejected by the owner and removed. Authors: [train-sounds.md](../../../public/assets/licenses/train-sounds.md). The rail sound is unchanged.
- **Horn.** Recordings of real locomotive horns (WABCO E2-B1 on the carts, Nathan M5 on the heavy locomotive); it sounds as long as H is held and carries 300 or 420 m.
- **Lamps.** White at the leading end, red at the tail. Above the ground the light of the hands, free while driving, lights the track ahead, so no light was added to the scene.

| Check | Island | Result |
| --- | --- | --- |
| `tests/unit/world/freight.test.ts` | – | 4/4 |
| `train-qa.mjs freight` | 731942 | 7/7 |
| `train-qa.mjs ride` | 731942, 4242 | 13/13 each |
| `train-qa.mjs save`, `couple` | 731942 | 9/9, 5/5 |

The sounds were checked by their spectrum and loop seams, **not by ear**. **Not done yet:** freight terminal. **Not measured:** frame time.

## Stations, freight terminal and second tracks (X17, X18, X24)

- **Halls below.** Steel beams, water mains, cables on a tray, service doors, an emergency phone and a hose box, stop signs and distance marks join the benches, boards, puddles and faltering tubes that were there. A train that stands in a hall is lit by its tubes; it was nearly black before.
- **Car parks.** Stops with room have a paved car park reached by a road: bays, crossing, P sign, lamp, bin, sometimes a wreck, tyres or pallets and loot barrels of the usual kind. The metro has a tall name sign there. Steps lead up to the platforms above the ground.
- **Freight terminal.** One a world, at the first stop with a car park: a shed with racks, a ramp and a crane. The racks hold 2400 pieces, are saved and start empty; a wagon that stands within 34 m is emptied or filled with one button.
- **Second tracks.** At stops with room and on one long stretch in the open where the land allows it. Tunnels and halls widen for them and get columns.

Survey of 16 islands (731942, 4242, 42, 1 to 10, 15, 99, 1234): every one has a terminal, a second track at the first stop, two to five second tracks in all and a road to all four stops. 8 have the long stretch (112 to 180 m). Not every stop has room for a car park.

| Check | Island | Result |
| --- | --- | --- |
| `tests/unit/world/transport.test.ts`: second tracks, car parks, terminal | test islands | passed |
| `train-qa.mjs twin`: every second track on both branches, then past the sets that stand there | 731942, 4242 | 3/3 each |
| `train-qa.mjs terminal`: on foot by steps and ramp, racks, one button there and back | 731942, 4242 | 5/5 each |
| `train-qa.mjs ride`, `save`, `couple`, `freight`, `walk` | 731942 | 13/13, 9/9, 5/5, 7/7, 7 ways |
| `closed-qa.mjs` | 731942, 4242, 99 | closed |

The wall scan first failed on 4242 (2.09 % back faces): its eye, set 1.65 m over the ground, came out 13 cm above the raised floor of the shed, at its end. That eye now stands beside the shed, and 14 were added on its floor and past its end. The limit is unchanged. From standing height the same edge shows 0.15 %, less than the platforms (0.24 %); it was not removed.

Limits: on islands 3 and 15 the terminal has no second track, so loading there blocks the line. Lamps above the ground give no light at night (X10). The frame time of the new stations is not measured.

## Railway on the island map (X12)

- **Two levels.** Buttons "Surface / Povrch" and "Underground / Podzemí" and the key U. Zoom, place, layers, own markers and all former controls stay. When the player went down into the tunnels, the map opens on the underground.
- **Surface:** roads, bridges, railway, entrances of the metro, tunnel mouths, places, trains. **Underground:** the tunnels as thick lines over a dimmed island, stations, dotted ways to the entrances, points as they are set, trains. The other level stays visible as thin dots.
- **Stations.** A click, or the list in the key, opens a card: name, entrance square, stairs, car park, terminal, second track, next stations with the distance along the line. It sets the entrance as the target.
- **Source.** `transportLayers` takes everything from the line the trains run on; `mapFrame` reads trains and points from the running service. Two stations at places of one kind are told apart by a number, on the map and on the boards.

| Check | Island | Result |
| --- | --- | --- |
| `transport.test.ts`: lines, second tracks, points and portals of the map lie on the rails | test islands | passed |
| `scripts/qa/ui/map-rail-qa.mjs` | 731942 | 17/17 |
| `scripts/qa/ui/map-qa.mjs` (the former map check) | 731942, older worlds, Development Island | 32/32 |

## Looking at it from outside: Fly Mode

Fly Mode (Testing Mode, `Shift+F3` → FLY MODE, or `fly` in the terminal) passes through the ground.

| Key | What it does |
| --- | --- |
| K | ground as in the game → see-through → hidden; what grows and lies on it goes with it |
| N | line of the railway, ways down, names and depth of the stations, a dot for each engine |

The same is on the developer panel and in the terminal (`underground ground`, `underground line`). The marks are drawn from the points the trains run on and carry the names of map M (`transportLayers`).

What made things vanish before, and what holds now while flying:

| Cause | Now |
| --- | --- |
| metro and caves are drawn only near an entrance (130 and 120 m) | drawn at any distance |
| walls of tunnels face inward and are left out from behind | a see-through shell on their back; tracks, halls and trains show through |
| tunnels hold only their own lamp light | light of its own while the eye is outside, none inside |
| below sea level the picture turned into deep water | no water round an eye in the soil |
| trains end at 300 m, signals at 320 m, the view at 1700 m | trains and signals at any distance, view to 3200 m |
| the ground has no underside | two-sided while the view is on |

Normal play keeps all of these savings: the view exists only while flying, and `scripts/qa/world/underground-flight-qa.mjs` checks that everything returns to its state. Switching flight off inside the soil lands on the surface above.
