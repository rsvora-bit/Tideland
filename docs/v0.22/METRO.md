# Deep metro

New worlds of **revision 16** get a second railway. It is one closed line below the whole map: the main island, the bed of the sea and every small island. It never comes to the surface. Worlds of revision 15 and older stay as they were, because their owners may have built anywhere.

## What is there

- **Line.** @LINE@ It is the same for the same seed.
- **Tracks.** Two tracks. They run side by side, part into tunnels with a wall between them, and meet at points beside every station.
- **Stations.** One below the yard of the Harbor, one below every small island and one that joins the older metro. Stairs with a landing, a hall for tickets where the climb is long, platforms, signs, cables, lamps, doors to technical rooms and light switches.
- **Entrances of the islands.** Each house has a shape, material and roof of its own. Beside it stands a camp: a hut, a shelter or a supply depot, always open on both sides. Bare islands get a few trees, and each island at most four animals more. There is no loot in the camps and stations.
- **Trains.** The same engines, levers and brakes as on the older railway. Moving cars and what they carry are saved.
- **Gravel.** The bed has uneven edges and loose stones near the eye, on both railways. Stones have no solids and lie outside the way of the trains.

## How it is loaded

Shape, solids and lamps are made in sections near the player and taken away again behind them. Only the plan of the line is known at the start. A section takes 48 to 91 ms of work, spread over several frames. The surface is not drawn from deep inside.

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

@CHECKS@

## Open

- Not played by a person yet.
- On a moving train the physics engine needs about 4 ms a step, because the solids of the train move.
- No loot below; that is a decision about balance.
