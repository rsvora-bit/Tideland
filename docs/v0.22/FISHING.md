# Fishing 2.0

Extends the fishing of v0.20 (`src/survival/fishing.ts`, `src/app/FishingService.ts`). The stock of the water, the food of a catch and the traps are unchanged.

- **Seven more kinds:** roach, arctic char, eel, zander, herring, sea bass and redfish join perch, trout, pike, flounder, mackerel and cod. The size of the catch, and with it the food, is settled first by the old rule; the name of the fish follows from cold or warm water, marsh, depth, hour, rain and storm. So new kinds do not bring more food.
- **Three baits,** chosen in the hand: bait for any fish, berries for small fish that bite sooner, raw meat for the big hunters, slower.
- **Models:** every kind has a procedural body of its own (`src/rendering/fishModels.ts`), seen when it is landed.
- **Notebook and errands:** a first catch is written into the field notebook; the fisher at the Outpost asks for certain fish.

Checks: `tests/unit/gameplay/fishing.test.ts`, `scripts/qa/world/tracks-fish-v22-qa.mjs`.
