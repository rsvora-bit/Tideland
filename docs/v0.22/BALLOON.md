# Hot air balloon — technical design

**State: built and in the game** (approved with the brief of phase 2, 2026-12-30). Rules `src/world/balloon.ts`, service `src/app/BalloonService.ts`, view `src/rendering/craft/balloonView.ts`, model `tools/world-art/build_balloon_v22.py`, checks `tests/unit/world/balloon.test.ts` and `scripts/qa/world/balloon-v22-qa.mjs`. The design below was followed; the sound of the burner has not been judged by ear.

## What was looked at

- `src/world/bicycle.ts` and `src/world/horse.ts`: rules without graphics, stepped at 60 Hz, asked for heights and obstacles. The balloon fits the same pattern.
- `src/app/CraftService.ts`: one seat at a time, saved `helm`, panel. Boarding and the saved pilot can follow it.
- `src/physics/PhysicsWorld.ts`: `addMover` and `carry` hold a player on a moving floor. Loose items slide off (see [HARBOR-CARGO.md](HARBOR-CARGO.md)), so the pilot is **held in the basket** and nothing can be laid in it.

## Trial

The first trial, today part of `tests/unit/world/balloon.test.ts`, showed: cold it stays down; short burns hold 60 m within 45 to 75 m for more than three minutes; without fuel it comes down below 6 m/s; it cannot pass a wall, the ground or the edge; no start in a storm; it lands on water; 30 and 120 steps a second give the same flight within a metre. Not tried: camera, real terrain, trees, saving, looks.

## Flight

| Matter | Rule |
| --- | --- |
| Up and down | The burner warms the envelope, a vent lets warm air out. Lift against drag, no free physics body. |
| Direction | Only the wind, which turns with height. The pilot steers by choosing a height. |
| Fuel | Fuel cans; the trial has 300 seconds of burner in a full tank. |
| Shut-down | Empty tank or no pilot: it cools and sinks slowly. It never drops. |
| Weather | No start in a storm; a storm cools it and brings it down. |
| Collision | A box for the basket and a sphere for the envelope are cast ahead of the step. It stops and slides, damage only above 2.2 m/s downwards. |
| Landing | On ground, on water (it floats and can be left), never in a tree: the envelope pushes away from crowns. |

## Look and sound

Own model by a Blender script: envelope of 12 gores in canvas with the wave of the island, 9 m across and 12 m high, wicker basket for two, ropes, frame, burner, sand bags. Flame as two crossed cards with a flicker and one light. Own sounds: burner, creak of the basket, wind by height. The envelope sways a few degrees behind the basket; with less camera motion in the settings it hangs still.

## Controls

E board and leave · Space burner · C vent · G ground anchor when lying. Free look, no roll of the camera.

## Save

Optional `progression.balloon`: position, heat, fuel, `riding`. Checked on load. If the pilot was in the air, he is still in the basket; if the place is no longer free, the balloon lies on the nearest free ground with him beside it.

## Work, in order

1. Rules into `src/world/balloon.ts` with real terrain on ten seeds.
2. Plain box on the Development Island: boarding, camera, landing.
3. Measure the view from 60 and 150 m on the RTX 5060. Stop if it is over 550 draw calls or 2.6 M triangles.
4. Model, flame, sounds. 5. Save, map, item and recipe. 6. Balance: recipe and fuel approved by Roman as they are on 2026-12-31.
