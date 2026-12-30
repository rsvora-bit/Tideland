# Ore visuals — state and hand-over

**State: done and in the game.** Stone, metal and sulfur have new models and colours. High quality metal keeps its v0.19 model. Yields, places, capacities and tools are unchanged: only pictures were touched.

## What a player sees

| Ore | Silhouette | Material |
| --- | --- | --- |
| Stone | low blocks stacked in beds | pale warm grey |
| Metal | steep plates in a fan, tallest in the middle | rust brown with bluish flakes let into the faces |
| Sulfur | a cleft crag with two horns | grey with yellow veins; crystals grow out of the cleft |

Each has three variants. While it is mined it loses pieces in the same four stages as before.

## Modules

- `tools/world-art/build_ores_v22.py` → `ore_stone`, `ore_metal`, `ore_sulfur` in `public/assets/world-art/models-v22`. Our own procedural work, nothing taken over from elsewhere.
- `src/rendering/oreVisuals.ts`, table `LOOK`: colours, sheen and amount of veins. The shader is the old one.
- Triangles stay within the limits of v0.19: at most 5 100 / 1 480 / 540 for the three levels, one draw per rock.

## How to check

`scripts/qa/rendering/ore-look-v22-qa.mjs` photographs each ore near, from 18 m, in the dark and mined; the places depend on the terrain alone, so two builds compare picture by picture. D3D11, RTX 5060: 4 of 4, twice. `scripts/qa/world/rock-seating-qa.mjs`: every rock touches the ground in three worlds. `scripts/qa/world/gather-qa.mjs`: 7 of 7.

## Open

- In one run beside two other browsers the page of the ore check crashed ("Target crashed"). Two runs on their own passed. The cause was not established.
- The solid of an ore is still one box of nine tenths of its outline, so the gaps in a fan of plates cannot be entered.
- Frame time was not measured separately for the ores.
