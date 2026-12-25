# The ocean of v0.20

World revision 13. State of the work packages O-A to O-H: [backlog](BACKLOG.md).

## Why a new revision

Measured on revision 12 with the seeds 42, 99, 1234, 4242, 731942 and 314159: 50.3 to 55.8 % of the 1664 m square is sea, about nine tenths of it 6 to 9 m deep, nowhere deeper than 9.2 m. No place is deep enough for a building under water. A deeper bed changes the ground, so it needs a revision of its own; islands of revision 12 and older are bit for bit the same as before (heights, height picture, normals, colours and surface weights of twelve islands compared).

## Bed

- The fine ground keeps its 1664 m and 500 squares. Where the old bed lay below −5 m it falls with the distance from the shore: shelf to about 60 m, slope to about 215 m, then the open bed with swells, sand and groups of rock. The land is the same as in revision 12.
- Round it lies a ring of coarse ground with squares of 16.6 m. The sea is 2463 m across (half 1231 m). Its edge meets the fine ground on one straight line, so no gap opens. The ring is drawn only for an eye under water, except for beaches that go on there.
- Deepest corner of the fine ground on the six seeds: −28.8 to −32.0 m. 224 to 359 places of 90 m each have at least 9 m of water.
- `IslandTerrain.heightAt` answers for the whole sea; `seaHalf` is its half size. Drawing, collisions, swimming, plants, fish, the map and saves all use these two.

## Under water

- Light of the waves on the bed fades with depth and is gone at night and in a storm. Red is lost on the way to the eye. The view is longer than in older worlds and gets shorter with depth and at night. No rain falls below the surface.
- Plants and animals follow from the seed: sea grass to about 11 m, kelp from 5 to 23 m, brown weed on stone, cold water coral, sponges, anemones, urchins, stars and shells. Rocks are solid near the diver. Squares of 8 m are worked out a few in a frame.
- New fish: bream, pollock and a harmless basking shark. They are only seen; what a rod catches has not changed.
- All shapes are own work, made in `src/rendering/sea/seaShapes.ts`. No outside models or pictures.

## Checks

- `tests/unit/world/sea-floor.test.ts`: land unchanged, no step at the seam, drawn, solid and asked heights agree, plants by depth.
- `scripts/qa/world/ocean-qa.mjs`: bed and rocks stop a diver beyond the old edge, the current at the end, a save made there opens there.
- `scripts/qa/visual/ocean-views.mjs`: pictures by day, at night and in a storm.
