# Second pass: hands, upkeep, animations, places, rivers

2026-12-25, M5, High, Chrome with Metal. Pictures for approval: [SCHVALENI](../SCHVALENI.md) (Czech). The looks are **not approved yet** and v0.20 is not released.

| Asked for | State | What is there, what is not |
| --- | --- | --- |
| 53 materials and kits in the hands | done | the item catalogue counts no item with bare hands |
| Remaining changes of the reworked items | done | state of each item in the [catalogue](../ITEM-CATALOGUE.md) |
| Garage, boat shed, clinic, sunken boats | done | one of each and two boats on every new island. **Not done:** single vehicles between the places |
| Rivers and lakes on new islands | done | up to three lakes, rivers to the sea. **Not done:** fish and swimming animals in fresh water |
| Optional upkeep | done | off by default |
| Animations: wind generator, battery, grindstone | done | |
| Growth of the save | done | [measured, two faults fixed](SAVE-GROWTH.md) |
| Windows playtest on the RTX 5060 | prepared | [steps](../WINDOWS-PLAYTEST.md). **Not done:** no number from that computer exists |

## New islands

Everything new in the landscape belongs to world revision 10. Islands of existing saves keep theirs: three saves made by the earlier build were opened in both builds and compared, 24 of 24 parts the same (nodes, landforms, places, roads, barrels, stations, heights, biomes).

| Check | Islands | Result |
| --- | --- | --- |
| Rivers never rise, hold their water, reach the sea; no road through a lake, no place in water | 5 seeds, unit tests | pass |
| From the beach where the survivor wakes up to the nearest drink (rain barrel, lake or river) | 8 seeds in the game | 10 to 184 m |
| From there to the nearest lake or river | the same 8 seeds | 123 to 686 m; on three of them more than 450 m |
| Garage, boat shed, clinic on dry ground and reached on foot; two boats 3.9 to 6.4 m deep, near a shore | 5 seeds, unit tests | pass |
| Drinking, swimming, map, nothing growing or standing in the water | 731942, 4021, 88 in the game | 5 of 5 each |
| Doors, stairs, walls, notes, crates of all twelve places on land | 731942 in the game | 6 of 6 |
| Dive to both boats from the surface | 731942 in the game | 9 of 9; air 98 % and more when the crate is reached |

A few road points cross a river at a ford (0 to 7 on an island); there are no bridges. The boat shed first stood on an islet and the step into the clinic was too high under its low lintel; both were found by these checks and fixed.

## Speed

| Measured | Result |
| --- | --- |
| Official limits, High, graphics card p50 / p95 | 9.6 to 10.2 / 10.3 to 11.5 ms in four runs, limits 11.5 / 14.5 ms: pass |
| Draw calls, triangles | 470, 2.43 million; limits 550, 2.6 million: pass |
| Menu readiness, limit 5.5 s | 4.63 to 4.78 s in four runs: pass |
| The same for the commit of the morning (`6f12cbb6`), in turns | 4.60 to 4.77 s |

The first version of the rivers and places made the menu slower and passed the limit in only one of three quiet runs (5.39 to 5.71 s, the morning commit 4.83 to 4.97 s). Seating the rocks now skips repeated corners and only the ground near water asks how far the water is; the islands stay identical (`same-world`, positions of rocks). Runs directly after one another heat the computer: both commits then need 6 to 8 s, so the final runs had 75 s of rest between them.
