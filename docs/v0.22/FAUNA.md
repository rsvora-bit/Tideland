# Fauna 2.0 — state and hand-over

**State: done and in the game.** Twelve animals in the normal world, checked on D3D11 (RTX 5060) with `scripts/qa/world/fauna-v22-qa.mjs`. The horse has its model and clips; riding is stage F.

## Animals

| Animal | Where | What it does | Loot (hunting knife adds one of each) |
| --- | --- | --- | --- |
| Wolf, boar, deer, fox, hare, goat, bear | as before; ids, places, health and yields unchanged | wolf, bear and boar threaten first (`warn`), shy animals lift their head before they run (`watch`), the hare zigzags | unchanged |
| Wild hen | grassland and light forest, 5 groups of up to 3 | pecks, runs off with beating wings, crows by day | 1 meat, 3 feathers |
| Island viper | dry land, marsh, low rocks; 7 | coils and hisses for 1.25 s, bites only somebody who stays within 1.7 m; never leaves its hole by more than 7 m | 1 meat, 1 hide |
| Polar bear | snow, 2 | rises on its hind legs from 25 m, charges below 17 m | 7 meat, 6 hide, 5 fat |
| Saltmarsh crocodile | banks of marsh and coast, 4 | basks, swims, gapes from 11 m, lunges below 6.5 m (13 m in water), returns to its bank after 15 m on land and 30 m in water | 4 meat, 5 hide, 3 fat |
| Grey shark | labs, rigs and sunken boats, at most 4 | circles a swimmer for 6.5 s with the fin above water, bites, turns away for 3 s; flees below 40 % health; stops when the swimmer leaves the water, sits in a boat or is in a laboratory | 5 meat, 4 hide, 5 fat |

Snake venom takes half a point of health a second for 25 s, never below 6, and ends with detox pills.

## Modules

- `src/combat/fauna/species.ts` numbers, bodies, yields. `behaviour.ts` viper, crocodile, shark. `pose.ts` smooth turning, tilt on slopes, timing of blows. `fallbackShape.ts` simple shapes used when a model cannot load.
- `src/combat/wildlife.ts` places, common rules and drawing. New species stand at the **end** of `HABITAT`: the place in the list seeds their random stream, so older animals keep ids and places.
- `src/rendering/envArt/worldArtCatalog.ts` gaits and the clip of each state. `src/audio/cues.ts` voices (own synthesis).
- Models: `tools/world-art/build_fauna_v22.py`, original procedural sculpt, rig and clips made in Blender from code; no foreign model, texture or sound. Publish with `tools/world-art/publish-v22.sh <raw dir> <species>…`.

## Rules worth knowing

- A blow lands in the picture when it lands in the rules (`blowTime`). New species can be dodged during the wind-up; damage and pace of the older species did not change.
- A killed animal falls, stays about five seconds and sinks away. The loot goes to the player at once, as before.
- Animation: every frame up to 26 m, every second frame to 48 m, every fourth beyond; nothing beyond 100 m. Detail levels change at 22 and 60 m.
- New animals also come to older islands. None of the dangerous land species gets a home within 60 m of what the player has built there.
- Turrets shoot at polar bears and at crocodiles on land, at vipers only when they were hurt, never at hens.

## Open

- Trophies of the proposal are not made. Fighting a shark is possible with every weapon that works under water; no harpoon exists.
- Older animal files in `models-v4` and `models-v5` are no longer loaded by the game, only by the art showcase. They can go when that is changed.

## How to verify

`npx vitest run tests/unit/gameplay/new-fauna.test.ts tests/unit/gameplay/varied-fauna.test.ts tests/unit/gameplay/wildlife-combat.test.ts`, then a QA build with `node scripts/qa/world/fauna-v22-qa.mjs [species,…]`.
