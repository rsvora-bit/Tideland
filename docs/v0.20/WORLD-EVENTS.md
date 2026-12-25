# Small places and world events of v0.20

In development, only in worlds of revision 12 (`?world=12` in a test build).

## Places

The catalogue already had a roadside garage, a coast station and three radio places, so the new ones differ from them and depend on each other.

| Place | Where | What to do there |
| --- | --- | --- |
| Substation | open country, away from the road | Mend the board (4 wiring, 2 machine parts, 1 fuel). It stays on and feeds the other two. |
| Petrol station | beside a road | With power the pump gives fuel: five cans in the tank, one more every ten minutes of play. |
| Lighthouse | a headland with sea on most sides, always reachable on foot | Winding stairs to the balcony and a chest. With power it can be switched on: its beam turns at night and supply planes come sooner. |

Each has a chest, a sealed case and a note that names the next place. State: `progression.placePower` (`src/survival/placePower.ts`). Models: `tools/world-art/build_places_v13.py`.

## Supply plane

`src/survival/airDrop.ts` holds the rules, `src/app/AirDropService.ts` the picture and sound.

- **When:** first after 20 minutes of play, then 25 to 40 minutes after the last one ended; 15 with a shining lighthouse. Only between 6 and 19 o'clock, never in a storm or fog.
- **Warning:** a message, the sound of the engines, and the plane in sight about 1.5 km away.
- **Where:** 150 to 570 m from the player, on level ground that can be reached on foot, clear of water, roads, rails, trees, places, chests and buildings. If something was built there in the meantime, the crate comes down beside it.
- **Then:** the crate sinks on a parachute, the map shows it, orange smoke stands over it for 8 minutes.
- **Reward:** its own table: scrap, sheet metal, machine and technical parts, fuel, food, bandages, ammunition.
- **End:** when the crate is emptied, or 25 minutes after the landing if the player is not within 45 m.
- **Save:** everything moving follows from the start of the flight, so a save in mid-air goes on where it was, with one crate.

The sound is the CC0 recording of a diesel engine played faster, not a recording of an aeroplane.

## Considered, not built

| Idea | Estimate | Why not now |
| --- | --- | --- |
| Cargo ship along the coast | 4 to 6 days | a moving deck to walk on, guards, a route round every island |
| Guarded convoy on the road | 5 to 8 days | needs vehicles and drivers that can use the road network |

## Renewal of the world, checked

Plants, trees, ores, animals, scavengers, barrels and roadside crates come back by play time, out of sight and not beside a base (`src/survival/renewal.ts`, `tests/unit/gameplay/renewal.test.ts`). No gap was found, so nothing was changed. Chests inside places are found once.

## Checks

`tests/unit/world/air-drop.test.ts`, `tests/unit/world/power-places.test.ts`, `scripts/qa/world/air-drop-qa.mjs`, `scripts/qa/world/power-places-qa.mjs`.
