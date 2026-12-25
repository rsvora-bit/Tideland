# Roads, railway and metro

Stage 8 of the [v0.20 plan](../../V0.20.0-WORLD-SURVIVAL-OVERHAUL-PLAN.md), items X2–X4. Written while the work goes on.

## How to see it

Islands with roads are world revision 12. The published game and new worlds still use revision 11. A development or QA build makes a revision 12 island with `?world=12` in the address. The switch becomes the default at the integration milestone. Saves keep the revision they were made with.

## One plan for the island

`src/world/transport.ts` plans everything from the land and the seed, before anything is built.

- The railway is one closed line with four stops. The first part runs over ground, the other three parts are the metro. Up to 14 layouts are tried and the one with the fewest faults stays: platforms off the ground, tight curves, long viaducts, thin cover.
- Roads: a ring between the large places as far as the shape of the island allows, side roads to the small ones, a dirt track into every yard. Slope is at most 15 %, on tracks 24 %.
- The ground is graded to the roads, never the other way round. Rivers keep their beds; roads cross them on bridges.

![Roads](../../screenshots/v0.20/roads.webp)

## Roads: what is built

Asphalt with cracks, patches, holes and worn paint belongs to the ground shader, so it cannot flicker against the ground. Bridges of concrete on main roads and of planks on side roads, culverts, guard rails above drops and water, a signpost at every fork with the nearest place that way in Czech or English, poles with three wires and some transformers, wrecks of cars, vans and pickups, tyres, pallets, appliances and scrap heaps. All models are made in `src/rendering/transport/` from plain shapes; no outside models, names or logos. None of them gives loot, so the economy is unchanged; barrels and crates stand beside the verge.

## Checks

| Check | Islands | Result |
| --- | --- | --- |
| `tests/unit/world/transport.test.ts`: same plan every time, one network, slopes, dry, above rivers, tunnel cover, map layers, not in the published game | 731942, 4242, 42 | 16/16 |
| `scripts/qa/world/transport-qa.mjs`: every road walked with real physics, bridges included | 731942 (5979 m), 4242 (5560 m) | pass |
| The same walk with an earlier step of the script | 1, 42, 99, 7 | pass |
| `same-world.mjs`: revision 11 islands before and after | 731942, 88 | identical |
| `map-qa.mjs` | – | 32/32 |

Not measured yet: frame time and memory with roads. The road picture is 2048² with four channels (16 MB) instead of one.
