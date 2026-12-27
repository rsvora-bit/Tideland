# Growth of a save

Measured on 2026-12-25 on the M5 with `node scripts/qa/world/save-growth-qa.mjs`: a real new island (seed 731942, 4,495 nodes, 196 containers) played for 200 island days, 100 hours of play, with the rules of the game. The player of the simulation empties whatever is near, leaves arrows and spoils lying, builds the 400-piece test base and fills a new chest every day.

| Day | Save | Structures | On the ground | Stations | Nodes and times | Containers |
| --- | --- | --- | --- | --- | --- | --- |
| start | 23 KB | | | | | |
| 1 | 55 KB | 9 | 14 | 23 | 7 | 1 |
| 10 | 219 KB | 95 | 65 | 32 | 22 | 3 |
| 25 | 233 KB | 95 | 66 | 47 | 19 | 5 |
| 50 | 262 KB | 95 | 66 | 73 | 20 | 5 |
| 100 | 315 KB | 95 | 68 | 124 | 20 | 5 |
| 200 | 418 KB | 95 | 69 | 226 | 22 | 6 |

What grows back leaves the save again, so after about ten days only what the player builds and stores adds to it. All five slots together hold a game of 200 days, and also five saves of 880 KB with 500 full large chests each.

## Found and fixed

1. **Saving stopped working.** A save with more than 500 things on the ground is refused as a whole. Dropping by hand kept to the limit, but arrows, the rest of a kill and items that did not fit the pack did not. The simulated player reached the limit before day 10. Now the oldest small pile joins another of the same item; only when no two piles fit does the oldest thing vanish.
2. **Every save read all five slots.** The list of slots was made anew from storage after each automatic save. It now remembers the text it has read. Day 200: 56.8 ms before, 17.5 ms after (median of 7).

## Limits that remain

- The browser allows about 5 MB for all slots. Five saves that each have 1,500 building pieces and 500 full large chests would not fit; this was calculated, not run. The game then says that the save could not be written.
- 17.5 ms is still about one frame on day 200.
- The simulation is a player who never rests; it was not compared with a real long game.
