# v0.19.0 release closure — 2026-12-24

Branch `dev/v0.19.0-player-experience`. Base: `f4924ad2` (last hotfix, Quick CI passed). `main` was `5cc1fd4f` and is unchanged until Roman orders the release.

## Why Full Release QA failed

[Run 51644815352](https://github.com/rsvora-bit/Tideland/actions/runs/51644815352) on `f4924ad2`. The logs of the failed browser jobs show the same picture: the game was still loading, or drew so slowly that the next step ran out of time. There were no page errors and no missing files.

**Fault of the game.** The moving coast picture in the menu and on the loading screen has its own worker and its own WebGL context. It asked for a full-size frame on every tick and never waited for the last one. With a graphics card this costs little. Without one, as in GitHub Actions, the frames queued up in the same process the game loads through, and loading starved. A player with hardware acceleration switched off would have met the same.

**Fix.** The worker waits for its own last frame, rests three times as long as a slow frame took, and stops after three frames over 400 ms. The still picture then stays until the page is loaded again. No time limit was raised.

| Start to the menu, software drawing, M5, 1280×720 | seconds |
| --- | --- |
| v0.18.0 | 45.9 |
| before the fix | 67.6; one of six starts loaded nothing in 28 s, older runs were not ready after 170 and 300 s |
| before the fix, still picture | 42.1, 41.5 |
| after the fix | 41.7, 43.2, 42.3 |

Software drawing on this computer says nothing about the speed of a real graphics card. On the M5 graphics card the picture still moves at 60 frames per second.

**A second fault of the game.** On the Development Island a candidate soil did not compile on the new landscape ground. It does now.

**Outdated checks**, what they verify stayed:

- The Ultra preset has shadows of 4096 px to 110 m since v0.19; the check still expected 3072 and 92.
- The clock of the island runs on between a click and the reading, so night and day are compared with a tolerance of 0.05 h.
- Material samples have name plates since the last hotfix. Each is drawn once and stays. The check for leaked textures leaves plates out and is as strict as before for everything else.
- The comparison with v0.16 opens a save written by v0.16. It still expected the solid shapes and places from before the hotfix of 2026-12-23 (`43d02d93`). Ids, kinds, trees, ores and drawn rocks must match as before. New rules: every rock that was solid stays solid in its place, a further solid shape must belong to a drawn rock, and only driftwood, flax and bushes that grew through a rock may move, within the 6 m the game searches. Found: 2 of 2,033 moved in each of two worlds, 2.39 m at most; 134 rocks stayed solid and 27 small ones became solid in seed 731942, 121 and 41 in seed 314159.

## Local results, Apple M5

On the state of the release commit: type check, 1,432 unit tests, archive test, release metadata, production build without the QA bridge, website build (18 published versions; v0.19.0 joins with its tag).

| Browser suites | Result |
| --- | --- |
| Island: world | 93 checks pass |
| Island: materials, six groups | 324, 324, 358, 392, 392, 392 checks pass |
| Island: shared materials, on `5f38023f` | 98 pass |
| Comparison with v0.16, two worlds | pass |
| Geometry, software drawing, on `5f38023f` | 4 pass |
| CP03/CP05, CP06, tree culling, CP07, collision 6, vegetation 117, rendering 97, Tech Tree 51, testing mode 52, interface 32 | pass on the first build of the loading fix, before the later commits |

## GitHub Actions

Full Release QA of the release commit is started after its push. Its number and result are added here when it ends; until then it is **not passed**.

## Not verified

- Windows and the RTX 5060: tested by Roman. No result is recorded here.
- The public game, archive and Pages: possible only after the release.

## Moved to v0.20

- The frame counter with a longer graphics line reaches about 50 px under the fading edge of the compass in a 1280 px window. `menu-fps-qa` reports it.
- Limits listed in the [last hotfix](FINAL-HOTFIX-2.md#known-limits) and the [last package](FINAL-PACKAGE.md#known-limits).
