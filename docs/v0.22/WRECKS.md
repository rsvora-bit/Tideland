# Large wrecks

New islands of world revision 15 get one of each, on the flattest bed of the right depth within 170 m of the shore (`src/world/wreckPlan.ts`): a broken coaster (kind 25, bed at −9.4 to −15 m), a flying boat (26, −5.4 to −9.5 m) and a tipped barge (27, −7.6 to −14 m). The two small sunken boats of older islands stay.

- **Rooms.** Coaster: open hold, engine room behind a bulkhead door, bridge, and the bow lying apart. Flying boat: cabin open aft and at both doors, cockpit. Barge: two flooded tanks behind a passage, one container open at both ends. Every room has a second way out.
- **Loot.** One sunken chest in the innermost room of each. It takes the place of a chest that would lie loose on the sand, so an island still has as many as before. No other loot was added.
- **Bed.** The hulls reach into the sand, with grit washed against them, corals, weed, kelp and stones.
- **Drawing.** Three levels of detail, nothing beyond 130 m, where the water has long hidden them; the surface carries the light nets of the sea.
- **No air pockets.** The diving rules treat everything below the waterline as water except the laboratories, which have their own closed volume and pumps. A pocket in a torn hull would contradict that.

Model: `tools/world-art/build_wrecks_v22.py` (original, procedural). Checks: `tests/unit/world/wrecks.test.ts` floods the solids with a diver-sized sphere and requires the chest to be reachable from the surface; `scripts/qa/world/wrecks-v22-qa.mjs` takes pictures in the game.
