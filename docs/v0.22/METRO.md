# Deep metro

New worlds of **revision 16** get a second railway. It is one closed line below the whole map: the main island, the bed of the sea and every small island. It never comes to the surface. Worlds of revision 15 and older stay as they were, because their owners may have built anywhere.

## What is there

- **Line.** On seed 731942 it is 5.9 km long and its bed lies 12 to 40 m below sea level, with nine stations and nine passing tracks. It is the same for the same seed.
- **Tracks.** Two tracks. They run side by side, part into tunnels with a wall between them, and meet at points beside every station.
- **Stations.** One below the yard of the Harbor, one below each of the six small islands and two that join the older metro. Stairs with a landing, a hall for tickets where the climb is long, platforms, signs, cables, lamps, doors to technical rooms and light switches.
- **Map.** Shows the deep line only to somebody below the ground, in any tunnel, cave, station or laboratory (`IslandMap.below`).
- **Entrances of the islands.** Each house has a shape, material and roof of its own. Beside it stands a camp: a hut, a shelter or a supply depot, always open on both sides. Bare islands get a few trees, and each island at most four animals more. Each camp has one food crate in a corner. A tool chest stands beside the fuses of every station and a food crate in its store, with the contents and the renewal of the same kinds on the surface (`deepLoot`, `campCrate`); approved by Roman on 2026-12-31.
- **Trains.** The same engines, levers and brakes as on the older railway. Moving cars and what they carry are saved.
- **Gravel.** The bed has uneven edges and loose stones near the eye, on both railways. Stones have no solids and lie outside the way of the trains.

## How it is loaded

Shape, solids and lamps are made in sections near the player and taken away again behind them. Only the plan of the line is known at the start. A section takes 48 to 91 ms of work, spread over several frames. Past the stairs the surface is left out of the picture: 134 instead of 424 objects and 0.2 instead of 1.3 million triangles in the station of the Harbor.

## Modules

| File | Content |
| --- | --- |
| `src/world/deepRail.ts` | plan of the line, stations and rooms |
| `src/app/DeepMetro.ts` | sections, solids, trains |
| `src/rendering/transport/deepStation.ts`, `stationSigns.ts` | stations, houses, signs |
| `src/rendering/transport/ballast.ts` | gravel and loose stones |
| `src/world/islandCamps.ts`, `src/rendering/transport/campWorks.ts` | camps, trees |
| `src/world/underground.ts` | what lies below the ground at a place |

## Checks

Seed 731942, RTX 5060, headless Chrome:

- `tests/unit/world/deep-rail.test.ts`: plan, rooms, bends and stations on four seeds.
- The platform of the Harbor looks the same with the surface left out; that the surface stays at the doors and stairs is covered by a unit test, not by a picture of every station.
- The whole ring ridden by train at a steady 18 m/s through all nine passing tracks: 6 429 m of riding, never off the line, the player moved 1.1 cm at most on the floor of the train.
- Loot: `scripts/qa/world/deep-loot-v22-qa.mjs` opens both kinds at the Harbor and three camps; unit tests check that nothing stands in the way in all nine stations on four seeds.
- Doors and light switches of all nine stations: `scripts/qa/world/deep-metro-qa.mjs` (31 December).
- Fast ride in real time: `scripts/qa/world/deep-ride-v22-qa.mjs`. `report.rushed` counts the sections that had to be finished at once.
- 36 worlds: both older stations are joined in 34, one of them in 2 (seeds 12 and 14); tightest bend 46.2 m, and the spare route with bends below 45 m was never used.

## Open

- Not played by a person yet.
- On a moving train the physics engine needs about 2 ms a step for somebody who stands and 4 ms while he walks.
