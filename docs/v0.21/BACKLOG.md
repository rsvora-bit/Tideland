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
- [x] A: fuse, blue and red card, sealed rooms; G: exit button inside, time left on the fuse. The small laboratories give a fuse and the blue card, the rig the red one, the store of the large laboratory reads it

Checked in the game at 1280 × 720 by `scripts/qa/gameplay/survival-v21-qa.mjs` (tools 7/7, home 11/11) and by `tests/unit/gameplay/survival-v21.test.ts`. Open: the look has not been approved by the owner; the balance is a first setting. `item-catalog.mjs --check` passes.

## E: Small Oil Rig
- [x] A: own model with four floors, four rooms, stairs, railings, crane, tower and flare; lights by day and night; loot; map card with floor plans
- [x] A: place in deep water on eight tested seeds, reached by boat or by swimming; collisions
- [x] G: world revision 14, five guards that keep to their floors
- [x] A: design of the Large Oil Rig for v0.22, [text only](../v0.22-LARGE-OIL-RIG.md)

Checked by `tests/unit/world/rig-plan.test.ts` (the whole way walked with the body of the game) and in the game by `scripts/qa/world/rig-qa.mjs` on seed 731942: walk 16/16, boat 7/7, guards 4/4, map 2/2, red store 6/6. An island saved by v0.20 opened unchanged on two seeds (`same-world.mjs --saved`). Open: the look and the strength of the guards have not been approved by the owner; the game itself was tried on one seed; the frame rate was seen only at the 60 fps limit of the M5.

## F: trains
- [x] A: own cab of each of four engines, moving levers and needles, start, coupling
- [x] A: controls that can be used while looking around (horn, lights, fan, emergency brake, half doors); vibration by speed that follows the setting for camera shake
- [x] Found on the way: the doorways of the tunnel workcart were too low to walk through (since v0.20); aim lagged one picture behind in a fast train
- [ ] The looks of the cabs wait for the owner

## G: materials
- [x] A: four motifs of metro stations (works, mine, stone, old tiles); concrete of halls and tunnels without repeated streaks or seams
- [x] A: repairs in the asphalt of roads and bridges are irregular patches instead of squares; wet wheel ruts
- [x] A: hull of the laboratories varied. Found on the way: its paint and growth had never been drawn, since the surface library replaces the line of the shader they were tied to
- [x] A: sea bed, coast and caves looked at, no fault found and nothing changed
- [x] G: water line of boats. Found on the way: the bed of the sea showed beside a hull in the trough of a wave; boats stood still in Fly Mode
- [ ] The looks wait for the owner

## H: winter
- [x] A: cold spells are cold enough for snow in the mild biomes (clouds, first flakes, gradual start and end and dry rooms exist since v0.20)
- [x] A: cover by surface: verges first, ruts of the road last, rails and railings stay dark
- [x] A: ice on lakes, ponds first; calm rivers only along the banks; rapids and the sea stay open; melting snow wets the ground; saved, old saves start without ice
- [x] G: thick ice carries, cracks as a warning, gives way; nobody is shut in under it; no fishing, trapping or drinking through closed ice; snow melts round fires
- [ ] G, later: snow blown off moving vehicles
- [ ] Sounds of ice and melting come with I. The looks wait for the owner

## I: sound and music
- [x] A: four engines with a voice each (gears, charger, air pump), brake air, engine stop, cab doors and switches
- [x] A: ventilation of the metro; the weather stays outside a tunnel (the beds came back on every update before)
- [x] A: devices: fuse, card reader, gate, button, mixing table, water wheel, wind generator; the rig has a generator, swell, groaning steel and chains
- [x] A: winter: cracking and singing ice, snow falling off branches, gusts, drops in a thaw, quieter leaves
- [x] A: music in six moods, composed by the game, with minutes of silence between the pieces; G: ducking by 6 dB, muffled closed cabs
- [x] G: console `hud`, `seed`; testers also have `music` and `winter`
- [ ] The sound waits for the owner's ears: nobody has listened to it yet, only levels and events are measured

## J: integration
- [x] Old saves, regression, benchmarks on the M5, late shaders, documentation: [results](INTEGRATION.md)
- [ ] Loading over the budget, the same in v0.20: menu 6.2 to 7.3 s (limit 5.5), world entry 0.45 to 0.59 s (limit 0.35)
- [ ] `living-nature-qa` stops at a check that also fails in v0.20 (`map-rail-qa` passes since 2026-12-28)
- [ ] One Full Release QA on the final candidate: the owner starts it
- [ ] RTX 5060: only the owner can measure it

## Extended queue K to P (assigned by the owner on 2026-12-27)
Moves combat, armour, defence and the Large Oil Rig from v0.22 into v0.21. Each stage: typecheck, unit tests, its QA scripts, commit, push.
- [x] K: living map (hour, snow, lamps, power lines, clouds, surf, real outlines, trees and rocks), one card for stations, laboratories and rigs: `scripts/qa/ui/map-live-qa.mjs`, `tests/unit/ui/map-live.test.ts`; the look waits for the owner
- [x] L: shadows of clouds drift over land and sea with wind and weather (mask in the sunlight, no pass), nets of light on hulls, legs, walls and sunken boats, chips of stone at every strike, hot air over burning furnaces, foam round rig legs and pile foundations; no new lights. High on the M5: GPU p95 11.8 ms. The looks wait for the owner
- [x] M: `C` crouches beside Ctrl, a click through the field glasses marks places, the rig, locomotives and supplies, rings of 11 m (switch) and 42 m (homestead), console `combatlog`, `kill`, `perf`, `hud 0|1`, `clear.drops`; saved goods, store room and loaded rounds are checked, sea water sheet released, freight window in the look of the inventory. Batteries and counted loot were right already and have tests now: `tests/unit/gameplay/v21-debts.test.ts`, `scripts/qa/gameplay/comfort-qa.mjs`
- [ ] `train-qa terminal` stops at the ramp of the freight terminal, the same in v0.20
- [x] N: weapons, attachments and armour of [I5 to I9](../v0.21-ITEMS.md): eight weapons, rifle cartridges, three frames found in crates, three parts kept on the weapon, four pieces of armour (the suit takes four places), research `gunsmithing`. The right button aims every firearm. Tests: `tests/unit/gameplay/weapons-v21.test.ts`, `tests/unit/rendering/weapons-v21-assets.test.ts`, `scripts/qa/gameplay/weapons-qa.mjs`. The figure in the inventory does not show the new armour. Looks and sounds wait for the owner
- [x] O1: armoured grade (2,000 HP, `hqMetal`), timber barricade, shotgun trap, automatic turret (10 W, a gun and its rounds) and groups that come for a claimed base: at the earliest on the fifth day and a day and a half after the beacon, in the evening, only with the player at home, two to six people. Raiders are never part of a save. Tests: `tests/unit/gameplay/base-defence.test.ts`, `tests/unit/rendering/armor-plates.test.ts`, `scripts/qa/gameplay/base-defence-qa.mjs`, `building-grades-qa.mjs`. Raiders walk through walls of rock and trees as all people of the island do. Looks and the sound of the turret wait for the owner
- [x] O2: Large Oil Rig: 38 × 38 m, six decks under a helipad, nine rooms, eleven guards, a landing and a pool where a submarine moors by itself. It stands 450 to 650 m off the shore in 24 to 42 m of water, at least 350 m from the small rig (eight seeds tested). A fuse and a red card open the vault; its chest unlocks in three minutes with an alarm and two groups of three heavy guards who use the flights; a button inside lets out. Plan `src/world/largeRigPlan.ts`, event `src/app/VaultEvent.ts`; the small rig keeps its plan. It belongs to world revision 14, so test worlds of v0.21 get it too; worlds of revisions 1 to 13 stay as they were. Tests: `tests/unit/world/large-rig.test.ts`, `tests/unit/gameplay/vault-event.test.ts`, `scripts/qa/world/large-rig-qa.mjs` (walk 22/22, dock 8/8, look 4/4 on seed 731942). [What differs from the design](../v0.22-LARGE-OIL-RIG.md). The look and the strength of the guards wait for the owner
- [x] P: Three.js and Rapier in files of their own, saves of v0.19.0 and v0.20.0 opened, measurements, timeline checked: [results](INTEGRATION.md#stage-p-files-loading-old-saves-and-measurements-m5-2026-12-27)
- [x] Menu before the island (approved by the owner), world entry 100 to 137 ms, pack lost on a rig stays there, steps on armour: [results](INTEGRATION.md#candidate-menu-before-the-island-and-world-entry-m5-2026-12-27)
- [x] Q: rigs with a wet band and growth on the legs, see-through gratings, coloured panels, deck numbers L1 to L4 and L1 to L6, a yellow helipad; two packs of original props in 3 LODs; steam, alarm beacons; two ventilation shafts on the large rig (grate on `E`, crouched only); laboratories with ports, section colours, wet skirtings, puddles, desks and instruments; more foam in deep water, crates that ride the swell: `ocean-overhaul-look.mjs`, `large-rig-qa.mjs` PART=shaft, `ocean-overhaul.test.ts`, [results](INTEGRATION.md#stage-q-ocean-overhaul-m5-high-2026-12-27)
- [ ] Q: the look waits for the owner. Guards do not use the shafts; an open grate is shut again after loading
- [ ] Playtest and benchmark on the RTX 5060: [guide](WINDOWS-PLAYTEST.md)

## Rejected or later
Workbench IV (rejected). Frozen sea and switches, weight of snow on roofs, frostbite, holes in ice, spoiling food, research table (not in v0.21).

## S: fixes from the playtest
- [x] A: clear cab doorways, smooth curves, smooth turn of the view
- [x] A: closed tunnel mouths, no ground through the track
- [x] A: the whole metro is dry; rooms behind its doors, slimmer benches, new entrance houses, light switch at each station
- [x] A: flight below the ground shows only what lies there and compiles nothing
- [x] A: the sea stays sea in flight; laboratories with position lights
- [x] A: sparks of a hard brake
- [ ] The looks wait for the owner; the lag has to be confirmed on Windows

## R: rigs, switches, shadow and figure
- [x] A: both oil rigs on opposite sides of new islands; islands from before keep theirs
- [x] A: light switches at surface stops, the petrol station, decks and rooms of both rigs (metro since S)
- [x] A: shadow of the player from the sun and from the nearest lamp, without a new light or shadow map
- [x] A: living figure in the inventory with every piece of clothing
- [x] A: new people of the island: three roles, two heads each
- [ ] The looks wait for the owner; not seen on Windows

## T: ballistics and combat
- [x] A: tracers, flashes, holes, cases, near misses, direction of a hit
- [x] A: people go round obstacles, take cover, bandage once, flank and aim before they shoot
- [ ] The feel of the fight and its difficulty wait for the owner; not seen on Windows
