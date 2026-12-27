# Vegetation distance

2026-12-25, Apple M5, ANGLE Metal, 1280 × 720, seed 731942. Script: `scripts/qa/rendering/vegetation-distance-qa.mjs`. Not measured on Windows.

## Cause

Whole chunks of the meadow, 64 m wide, gained and lost tufts at once, by the distance to the middle of the chunk, even a few metres from the player. Herbs were planned only inside 38 m on High and changed detail with a hard step.

## Now

| Level | Herbs | Meadow | Bushes |
| --- | --- | --- | --- |
| Low | 34 m | 90 m | 110 m |
| Medium | 52 m | 130 m | 160 m |
| High | 80 m | 180 m | 230 m |
| Ultra | 115 m | 260 m | 320 m |

Every plant has its own end inside the reach and grows in over the last fifth of it. Detail levels blend through a screen pattern. Ground ahead of a runner is planned first, within a small time per frame. Distant plants behind the camera are not drawn. No plant has moved.

## Speed

Without a frame cap, so the numbers compare the two builds; they are not what a player sees with vertical sync. High is the mean of two runs of each build in the order old, new, new, old, because the machine slows down as it warms up; Low and Ultra are one run each.

| Level | Place | Movement | FPS old → new | frame p95, ms | GPU p95, ms | frames over 50 ms | triangles, million |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Low | meadow | sprint | 253 → 242 | 5.1 → 5.5 | 3.9 → 3.9 | 2 → 0 | 0.89 → 0.89 |
| Low | meadow | turn | 180 → 176 | 7.5 → 7.6 | 5.3 → 5.4 | 0 → 0 | 0.98 → 0.98 |
| Low | wood | sprint | 189 → 187 | 7.0 → 7.1 | 5.1 → 5.6 | 0 → 0 | 1.24 → 1.25 |
| Low | wood | turn | 161 → 159 | 8.8 → 8.4 | 6.6 → 6.5 | 0 → 0 | 1.23 → 1.23 |
| High | meadow | sprint | 160 → 133 | 8.4 → 10.9 | 9.2 → 10.5 | 0 → 0 | 1.32 → 1.47 |
| High | meadow | turn | 124 → 109 | 10.9 → 13.6 | 12.8 → 15.0 | 0 → 0 | 1.72 → 1.89 |
| High | wood | sprint | 110 → 97 | 12.0 → 14.1 | 13.4 → 15.1 | 0 → 0 | 2.75 → 3.12 |
| High | wood | turn | 101 → 92 | 14.0 → 15.4 | 15.6 → 16.0 | 0 → 0 | 2.64 → 3.01 |
| Ultra | meadow | sprint | 101 → 100 | 14.1 → 13.9 | 13.6 → 13.5 | 0 → 0 | 2.40 → 2.61 |
| Ultra | meadow | turn | 82 → 82 | 16.2 → 17.5 | 18.4 → 19.1 | 0 → 0 | 3.24 → 3.52 |
| Ultra | wood | sprint | 74 → 69 | 18.1 → 27.5 | 19.9 → 22.3 | 0 → 0 | 5.38 → 6.15 |
| Ultra | wood | turn | 72 → 70 | 18.3 → 30.7 | 25.3 → 27.9 | 0 → 0 | 4.99 → 5.58 |

With the 60 Hz cap, High held 60 FPS in both builds and no frame took longer than 17 ms (walk, sprint and turn in both places).

## Limits

- High costs speed: see the table. In the wood the GPU p95 is above 14.5 ms on this path; the old build was already above it while turning. The budget itself is checked by its own benchmark scenes, still to be run.
- The new build has about 100 more draw calls on High.
- Medium was not measured.

## Performance limit (High, Apple M5, start clearing, 1280 × 720, no frame cap)

`test:performance` with the limits of `docs/performance/cp02-m5-high-spawn-v1.json`, 480 frames a run, 2026-12-25. No limit was changed.

| Build | GPU p50 (11.5 ms) | GPU p95 (14.5 ms) | Draw calls (550) | Triangles (2.6 M) | Menu (5.5 s) |
| --- | --- | --- | --- | --- | --- |
| v0.19, two runs | **11.88 / 11.76** | 13.81 / 13.74 | 540 / 541 | 2.516 M | 5.24 / **6.04** |
| v0.20 before the vegetation change | 11.38 | 13.43 | 542 | 2.516 M | **5.60** |
| First version of the change, two runs | **11.89 / 11.81** | 13.33 / 14.06 | **672 / 673** | **2.662 M** | **5.89 / 6.11** |
| Now, one run | **11.72** | 13.48 | 549 | 2.582 M | **5.84** |
| Before the vegetation change, repeated | 11.35 | 12.85 | 541 | 2.516 M | **5.63** |
| Now with the new wind, right after it | **11.59** | 13.43 | 550 | 2.582 M | **6.69** |

Bold values are over the limit. The first version drew too much. Now only plants near their own level are listed, small groups behind the player rest, grass and litter use two models instead of three, and distant plants are split into quarters only where that saves more than it costs.

**Open:** GPU p50 and the time to the menu are over the limit, in v0.19 as well. The full check therefore does not pass in either version. Draw calls are exactly at the limit. One pair of runs was thrown away: another check of mine ran beside it.

The frame rates further up were measured on the first version and have to be repeated.

## Speed after the savings

Old = the build before the change, new = the current one. Apple M5, 1280×720, frame rate not capped, the same paths. High ran twice for each build in the order old, new, new, old; the table shows the average of both. Medium and Ultra ran once for each build. The computer warmed up during the measurement: the second pair on High was slower for both builds, so differences of a few percent are within the noise.

| Level | Place | Movement | FPS old → new | frame p95, ms | GPU p95, ms | frames over 50 ms | triangles, million | runs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| High | meadow | sprint | 202 → 200 (-0.9 %) | 6.4 → 6.3 | 8.4 → 8.6 | 0.5 → 1.0 | 1.32 → 1.43 | 2 |
| High | meadow | turn | 160 → 157 (-2.4 %) | 8.2 → 8.2 | 15.2 → 16.1 | 0.0 → 0.0 | 1.74 → 1.85 | 2 |
| High | wood | sprint | 148 → 139 (-6.0 %) | 8.8 → 9.3 | 16.5 → 14.5 | 0.0 → 0.0 | 2.75 → 2.93 | 2 |
| High | wood | turn | 136 → 130 (-4.9 %) | 9.3 → 9.6 | 19.1 → 16.1 | 0.0 → 0.0 | 2.66 → 2.85 | 2 |
| Medium | meadow | sprint | 224 → 222 (-1.0 %) | 5.8 → 5.9 | 4.4 → 4.1 | 0.0 → 1.0 | 1.06 → 1.09 | 1 |
| Medium | meadow | turn | 157 → 160 (1.5 %) | 8.5 → 8.1 | 6.4 → 6.3 | 0.0 → 0.0 | 1.26 → 1.29 | 1 |
| Medium | wood | sprint | 157 → 155 (-1.3 %) | 8.1 → 8.2 | 6.0 → 6.2 | 0.0 → 0.0 | 2.00 → 2.04 | 1 |
| Medium | wood | turn | 137 → 137 (0.0 %) | 9.3 → 9.2 | 7.7 → 7.6 | 0.0 → 0.0 | 1.98 → 2.02 | 1 |
| Ultra | meadow | sprint | 115 → 117 (1.6 %) | 11.7 → 11.6 | 13.2 → 12.5 | 1.0 → 1.0 | 2.40 → 2.32 | 1 |
| Ultra | meadow | turn | 93 → 93 (-0.4 %) | 13.9 → 14.1 | 18.2 → 17.6 | 0.0 → 0.0 | 3.25 → 3.22 | 1 |
| Ultra | wood | sprint | 95 → 93 (-1.7 %) | 13.8 → 14.0 | 33.1 → 34.0 | 0.0 → 0.0 | 5.38 → 5.48 | 1 |
| Ultra | wood | turn | 84 → 83 (-1.8 %) | 16.3 → 16.0 | 28.0 → 22.8 | 0.0 → 0.0 | 4.98 → 4.92 | 1 |

In some of the runs one frame of 85 to 194 ms came during the first sprint, in the old build too. Six shaders that were prepared only when first seen now belong to the loading (`test:late-shaders`), but a long frame still came in two runs after that, so they were not the only cause. In the next six runs, three of each build, it did not come at all. The cause is not known.
