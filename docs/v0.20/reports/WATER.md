# Sea, rivers and lakes (stage 8, water)

Measured on the Mac M5, built from the commit that adds this file; "before" is `0d6ae1f5`. Pictures: [before left, after right](../../screenshots/v0.20/water-before-after.webp).

## Causes

| Seen | Cause | Proof |
| --- | --- | --- |
| Lakes disappear under pale water that moves with the sea | The sea is one opaque plane under the whole island. Its waves rise to 1.4 m, and beds of low lakes lie at 0.4 to 1.4 m, so the crests came up through the bed | On seven islands 8 of 21 lakes had 41 to 65 % of their bed below the highest wave of a storm (sea level sampled over 400 s) |
| Regular triangles along the edge of rivers and lakes | The ground has a corner every 3.33 m, but the bank rose within 1.35 m (river) and 2.4 m (lake). Each square met the slope at another place. White foam cut off at the waterline drew the triangles once more | Deviation of the waterline of the lakes from its smooth plan, four islands: 0.19 to 0.23 m |
| A wedge of sea runs up the river; ring of foam before the mouth | The opaque sea was drawn over the river where it stood higher, and the banks of the river were heaped up on the sea floor | fixed cameras `mouth-high`, `mouth-top` |
| Eyes under water did not match the picture near the coast | The mesh of the sea bends only every 25 m; the game asked for the exact wave between its corners | now both use the same flat triangles |

## What changed

- **In every world with fresh water** (drawing and levels only, the ground stays): the sea is not drawn in lakes and above the mouths; a river rises with the sea at its mouth and falls to it at its end; its colour, clearness and foam pass into those of the sea. Swimming, drinking and the view under water ask for this same surface.
- **In new worlds** (world revision 11): banks rise evenly over more than two squares of the ground, rivers widen before the sea, high steps in a river become longer rapids, the ground beside the water is wet.

## Checks

| Check | Result |
| --- | --- |
| `tests/unit/world/water-levels.test.ts`: seven islands, revisions 10 and 11 | passed; deviation of the waterline now 0.08 to 0.13 m |
| `scripts/qa/world/water-levels-qa.mjs`, storm, islands 731942 and 4242 | lakes keep their level to the millimetre while the sea goes from −1.39 to 1.20 m; the end of a river follows the sea |
| `scripts/qa/world/same-world.mjs --saved`, islands 731942 and 88 | a world saved before the change is the same: nodes, places, roads, heights, biomes |
| `scripts/qa/visual/water-edges.mjs`: islands 731942, 42, 4242 by day, storm, night, low and high sea, from above | looked at; no wedge, step or sea in a lake |
| rivers, fresh water and drinking suites | passed |

## Left

- Where a stream comes down a steep hillside it still falls steeply: up to 14 m between two points of its plan on island 42. No gentler bed was possible within the depth a river may cut. Such places have no waterfall of their own yet.
- The frame time of the changed sheet was not measured apart; it is part of the measurement at the integration milestone.
- In a storm the sea near the viewer is paler than far away, with a visible border. It was so before; it goes to the graphics batch.
- Roman's own pictures and the research document by Gemini did not arrive with the brief. The faults were found again in the game instead.
