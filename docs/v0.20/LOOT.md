# Loot and places

Today's rules and numbers: [LOOT-AND-COOKING.md](../LOOT-AND-COOKING.md); the code in `src/survival/containers.ts` and `economy.ts` decides. This is the plan on top of them.

## Principles

- **One player.** Nobody else empties the island. Loot shortens the way, nature stays the main source of wood, stone and food.
- **The place tells the content.** A garage has components, a camp has food, the coast has canvas and rope.
- **Known by shape**, not only by colour.
- **No reroll by loading.** Contents follow from the world, the name and the number of renewals. Saves hold only emptied containers.
- **Renewal** out of sight, over 45 m away, never in a base. As today.
- New containers and places appear only in new worlds (new world revision). Old islands stay the same.

## Containers

| Container | State | Content | Where | Back after |
| --- | --- | --- | --- | --- |
| Blue barrel | in the game | scrap, some metal | roads, coast | 25 min |
| Yellow barrel | in the game; + pipe, spring | components | roads, industry | 30 min |
| Junk heap | in the game; + pipe, sheet metal | scrap, metal | industry, yards | 40 min |
| Food crate | in the game; + canned fruit | food, water | camps, houses, coast | 45 min |
| Supply bag | in the game; + cloth | little food | roads, vehicles | 35 min |
| Red barrel | in the game on new islands | fuel | roads, garage | 40 min |
| Large supply crate | in the game on new islands | tarp, glass, components, one valuable thing | places far from roads, at most one per place | 60 min |
| Tool chest | in the game on new islands | spring, sheet metal, gears | garage, vehicles, quarry | 50 min |
| Medical case | in the game on new islands | dressings, herbs, rarely a trauma kit | clinic, station, wreck | 60 min |
| Sunken chest | in the game on new islands | canned fruit, scrap, a rare component | sea bed, 3 to 7 m deep | 60 min |

Times and chances of new containers are first proposals. E6 decides them with a simulation of 200 worlds.

## Places

| Place | State | Reason to go |
| --- | --- | --- |
| Relay, quarry, camp, wreck, pier, storm watch | in the game | research parts, power, sealed cases |
| Forest cabin, guard shelter, warehouse, coast station, camp, lookout, overgrown house | in the game since v0.19, each with a note | mixed loot and a story |
| Roadside garage | in the game on new islands | components, fuel, tool chest |
| Boat shed | in the game on new islands | rope, tarp, wood, canned fish |
| Field clinic | in the game on new islands | medicine and herbs |
| Abandoned vehicles: utility truck, van, fishing boat | planned | small loot between places, 1 per 400 to 700 m of road |
| Sunken boats, two on an island | in the game on new islands | parts, dressings, rarely research parts; bed 3.9 to 6.4 m deep, reachable with one breath |

## Placement rules

1. At least 150 m between large places, as today (`APART` in `src/world/outposts.ts`).
2. Vehicles stand beside the road, not on it, on ground under 8° of slope, never over a resource node.
3. Within the first 250 m from the start: food and water once, no valuable crate.
4. Nothing inside rocks, houses or water, unless it belongs there. Test: 20 seeds, 0 collisions.
5. No more than 600 remembered containers (`MAX_CONTAINERS`).

## Economy checks

- 200 simulated worlds: expected scrap, components and food per hour on three routes (road, coast, inland).
- An hour of looting gives no more scrap than 1.5 times that of v0.19.
- Every rare part has at least two sources, so that no research waits on luck.
- A yellow barrel stays better than a blue one in every 10 minutes of play.
