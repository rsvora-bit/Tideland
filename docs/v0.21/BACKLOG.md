# v0.21 backlog

[Plan and decisions](../V0.21.0-SURVIVAL-2-PLAN.md). **A** = approved in the owner's brief, **G** = recommendation by Gemini that was taken over. Boxes are ticked only for what is built and checked.

## B: inventory and crafting
- [x] A: search, favourites, groups with pictures, what is missing on each recipe
- [x] A: menu of an item, tooltips, keys, sorting of the pack
- [x] A: dragging onto the figure and back; layout by window size
- [x] G: quick move by Shift in the pack and at stations; cancelling the queue with the materials returned

Checked in the game at 1920 × 1080 and 1280 × 720 (`scripts/qa/ui/inventory-desk-qa.mjs`). Open: the look has not been approved by the owner.

## C: workbench and tree
- [x] A: overview of locked and unlocked recipes, clear levels of the bench
- [x] G: vertical tree with tabs I to III

Checked by `scripts/qa/tech-tree/` (overview at both window sizes, keyboard, the long run with reloads) and `cp06-progression-qa.mjs`. Open: the look has not been approved by the owner.

## D: items, power, access
- [x] A: electric furnace, mixing table, three teas, syringe, pills
- [x] A: salvaged axe and icepick, chainsaw, jackhammer
- [x] A: field pack (12 places, saved), gear locker; G: lost pack with 42 places
- [x] G: blueprints (workshop drawings) as rare finds
- [ ] A: fuse, blue and red card, sealed rooms; G: exit button inside, time left on the fuse. The items, models and the rules (`src/survival/access.ts`) exist and are tested; nothing in the world gives or uses them until the rig and the laboratories get their doors (E)

Checked in the game at 1280 × 720 by `scripts/qa/gameplay/survival-v21-qa.mjs` (tools 7/7, home 11/11) and by `tests/unit/gameplay/survival-v21.test.ts`. Open: the look has not been approved by the owner; the balance is a first setting. `item-catalog.mjs --check` still reports the fuse and both cards as items without a source, on purpose, until E.

## E: Small Oil Rig
- [ ] A: model, floors, collisions, place on several seeds, reachable by boat, loot
- [ ] G: world revision 14, guards on floors
- [ ] A: design of the Large Oil Rig for v0.22, text only

## F: trains
- [ ] A: own cab of each of four engines, moving levers and needles, start, coupling
- [ ] A: controls that can be clicked while looking around; vibration by speed that follows the setting for camera shake

## G: materials
- [ ] A: four motifs of metro stations, tunnels, roads, bridges, laboratories, sea bed, coast, caves
- [ ] G: water line of boats

## H: winter
- [ ] A: gradual snowfall in mild biomes, cover by surface, shelter
- [ ] A: ice on lakes, melting, wet ground, saved; G: walking on ice, warm ring around fires

## I: sound and music
- [ ] A: engines, rails, metro, devices, rig, winter, music; G: ducking, muffled cabs

## J: integration
- [ ] Old saves, benchmarks on the M5, late shaders, one Full Release QA, documentation
- [ ] RTX 5060: only the owner can measure it

## Rejected or later
Workbench IV (rejected). Frozen sea and switches, weight of snow on roofs, frostbite, holes in ice, spoiling food (not in v0.21). Combat, armour, research table, Large Oil Rig, `combatlog`, `kill` (v0.22). Splitting of the bundle (own technical update).
