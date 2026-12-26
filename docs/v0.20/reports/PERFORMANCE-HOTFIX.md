# Performance hotfix, 2026-12-26

Apple M5 (Metal), Chrome, 2560 x 1305, Ultra, Vibrant, render scale 100 %, no frame limit, seed 731942, the benchmark of the game itself. Before: `7c0983cb`. After: `ca39b92e`, for the repeated routes the state of this report. **Not measured on the RTX 5060.** Each cell reads before → after.

## Cause and repair

The long frames were shaders linked during play for the first time: lamps came into view, the number of lights changed, and every material needed a new program. Now the number of lights stays the same, shaders are ready before the game starts and stay for the next island, and things out of view are left out earlier. Quality of textures, models, plants, light and water, the preset and the render scale are unchanged.

## One pass over all scenes

| Scene | average FPS | 1 % low | p95 ms | p99 ms | longest frame ms | long frames | draw calls |
| --- | --- | --- | --- | --- | --- | --- | --- |
| coastal-railway | 56.6 → 52.7 | 20.7 → 39.8 | 21.9 → 23.1 | 24.5 → 24.6 | 141 → 30 | 3 → 0 | 728 → 533 |
| train-cab | 53.8 → 60.1 | 40.2 → 41.2 | 21.4 → 20.6 | 22.8 → 23.0 | 32 → 30 | 0 → 0 | 563 → 488 |
| railway-bridge | 56.5 → 57.5 | 47.1 → 42.8 | 20.3 → 20.3 | 21.6 → 22.1 | 24 → 29 | 0 → 0 | 486 → 446 |
| double-track-junction | 50.9 → 57.1 | 36.1 → 33.9 | 23.7 → 20.3 | 27.2 → 27.1 | 30 → 32 | 0 → 0 | 606 → 522 |
| road-junction | 49.3 → 49.6 | 14.7 → 32.5 | 24.5 → 23.3 | 32.3 → 24.6 | 169 → 39 | 3 → 0 | 778 → 523 |
| underground-metro | 67.4 → 76.9 | 48.4 → 54.4 | 18.3 → 15.8 | 20.2 → 17.4 | 24 → 21 | 0 → 0 | 731 → 627 |
| night-metro | 69.6 → 77.6 | 9.9 → 49.8 | 20.7 → 16.8 | 23.8 → 19.1 | 250 → 22 | 6 → 0 | 515 → 459 |
| forest-zipline | 41.6 → 41.3 | 32.4 → 22.5 | 27.3 → 27.6 | 29.4 → 43.4 | 33 → 46 | 0 → 0 | 753 → 571 |
| river-estuary | 68.2 → 69.6 | 19.4 → 44.2 | 17.9 → 18.3 | 19.4 → 19.9 | 206 → 28 | 3 → 0 | 220 → 213 |
| river-rapids | 44.6 → 46.7 | 37.4 → 32.2 | 25.5 → 24.7 | 27.3 → 26.4 | 29 → 40 | 0 → 0 | 813 → 569 |
| lighthouse-coast | 62.5 → 65.5 | 31.2 → 40.7 | 18.8 → 18.0 | 20.3 → 19.5 | 119 → 29 | 1 → 0 | 749 → 438 |
| boat-journey | 74.8 → 83.2 | 57.5 → 48.5 | 16.3 → 15.1 | 17.7 → 19.4 | 20 → 22 | 0 → 0 | 486 → 311 |
| ocean-dive | 55.8 → 55.4 | 3.2 → 25.2 | 20.7 → 21.8 | 36.5 → 36.8 | 746 → 42 | 6 → 4 | 116 → 120 |
| underwater-lab | 118.2 → 113.8 | 84.1 → 73.6 | 10.9 → 10.9 | 12.3 → 12.3 | 14 → 19 | 0 → 0 | 152 → 153 |
| mountain-snowfall | 68.5 → 68.4 | 47.6 → 56.1 | 17.7 → 17.6 | 19.8 → 18.8 | 26 → 20 | 0 → 0 | 641 → 456 |
| supply-drop | 47.0 → 45.5 | 37.4 → 31.2 | 24.1 → 24.7 | 25.4 → 26.6 | 32 → 37 | 0 → 0 | 664 → 576 |
| development-island | 59.3 → 78.2 | 42.7 → 53.9 | 19.3 → 15.2 | 99.0 → 45.1 | 903 → 1098 | 28 → 27 | 271 → 259 |

Long: more than 25 ms and twice the median. On the Development Island the long frames are the change of the world itself.

## Repeated, alternating and with the machine at rest

Seven routes had a lower 1 % low after the change. The four with the clearest loss or the most traffic were run again, four times each; railway bridge, underwater lab and supply drop were not. Means:

| Scene | average FPS | 1 % low | p99 ms | longest frame ms (worst run) |
| --- | --- | --- | --- | --- |
| double-track-junction | 57.6 → 60.6 | 29.3 → 40.6 | 25.9 → 20.6 | 81 → 33 |
| forest-zipline | 43.0 → 42.4 | 23.5 → 29.4 | 41.7 → 28.6 | 47 → 46 |
| river-rapids | 44.0 → 44.1 | 37.1 → 33.9 | 27.2 → 27.6 | 30 → 43 |
| boat-journey | 72.9 → 80.7 | 51.8 → 58.4 | 18.4 → 16.2 | 27 → 25 |

Three of them are better; the first pass was disturbed. **River rapids is a little worse in its 1 % low:** one or two frames of 29 to 43 ms in a run. A profile shows about 10 ms of waiting in the upload of buffers while the graphics queue is full, and no shader and no extra work of the game. Open.

On the M5 the graphics chip sets the pace, so averages change little. With 640 pixels of width, where the processor sets it, the rapids went from 151 to 179 FPS.

## Loading

A second island links 251 instead of 551 shaders. After the start 120 were linked before, now none (`late-shaders-qa` passes, 5 of 5). The last two were shadow shaders: three makes them when the first thing of a kind stands in the light, and only at some changes from one thing to the next. One thing of each kind is now drawn for the shadows behind the loading screen. The tables above were measured before this last step. Menu 4.46 to 4.60 s, before 4.63 to 4.67 s (limit 5.5 s).

## Still to be measured

The same benchmark on the RTX 5060. Roman's numbers before: Quick 122.8 / 42.4 (average / 1 % low), Cinematic 136.2 / 76.4, Grand 133.0 / 73.3, Night Metro 127.3 / 25.6 with a lowest value of 2.3 FPS.
