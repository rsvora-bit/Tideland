# Check of the main island, 2026-12-26

Seeds 424242, 1234567 and 2026, 44 or 45 views each: coast, rivers, lakes, bridges, junctions, crossings, tunnel mouths, stations, metro, entrances, caves, all three laboratories, landmarks, mountain, storm and night forest. In addition the automatic checks listed below. Coordinates are x, z of the world.

## Found and repaired

| Place | What was wrong | Cause | Repair |
| --- | --- | --- | --- |
| 424242, first tunnel mouth: stand at -97.6, 113.3 and look in towards -105.7, 104.5 | a bright patch deep in the tunnel | the line goes below sea level, and the sea was drawn there too, under the hill | the sea is left out under land higher than 4 m; the highest wave of the worst storm stays below 3 m (`sea-under-land.test.ts`) |
| 424242, second tunnel mouth: stand at 433.9, -149.0, look towards 425, -141.8 | a triangular hole in the ground beside the portal | the slope before the mouth is cut away, its cut edge stayed open | low walls along the cut |
| 2026, road at 206 to 214, 445 | the road dropped 3 to 4 m into the car park of a metro stop | the levelled yard always won over the road | a paved road keeps its bed, the yard ends beside it; also on seeds 99 and 7 (`road-yards.test.ts`, eight seeds) |
| 2026, freight shed at the first stop; 424242, crossing at 279, 430 | edges of 6 to 15 mm seen from behind; not visible to the eye | end wall higher than its floor, kerb without a top | same height, kerb with a top |

The third repair changes the ground at such a car park in worlds of v0.20 (revision 12 and 13), saved ones included. Worlds of v0.19 and older have no roads of this kind and stay as they are. On seeds 424242, 731942, 1234567, 42 and 4242 no road was cut off.

## Automatic checks

| Check | Seeds | Result |
| --- | --- | --- |
| `closed-qa` railway closed from every side, no hanging water | 731942, 424242, 1234567, 2026 | passed |
| `transport-qa` every road walked | 731942, 424242, 2026, 99, 7 | passed |
| `road-joints-qa` | 424242, 1234567, 2026, 99 | passed |
| `water-levels-qa` | 424242, 2026 | passed |
| `stairs-holes-qa` | 424242, 2026 | passed |
| `caves-qa walk` | 424242, 2026 | passed |
| `solid-world-qa` | 2026 | passed |
| `snowfall-qa` | 424242 | passed |

`transport-qa` walked nine metres straight and so cut sharp bends. Where that misses, it now walks the same stretch from point to point, with the same limits; the drop on seed 2026 failed both ways.

## Not covered

Other seeds, and a person walking the island. Snowfall was checked by its own script, not in the tour of views.
