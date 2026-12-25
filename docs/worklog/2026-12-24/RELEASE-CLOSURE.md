# v0.19.0 release closure — 2026-12-24

Branch `dev/v0.19.0-player-experience`. Base: `f4924ad2` (last hotfix, Quick CI passed). `main` was `5cc1fd4f`. **Released on 2026-12-25**, see [below](#release-2026-12-25).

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

### Run #403: the Development Island under software drawing

[Run #403](https://github.com/rsvora-bit/Tideland/actions/runs/51658896286) on `6cac8d04` failed only in the Development Island jobs (rendering, vegetation, world, shared materials and material shards). They stopped at waits of 10, 30 and 60 seconds.

- **Cause:** one frame of the island takes about three times longer to draw on a processor than in v0.18 (Low preset, 1920 × 1080, SwiftShader on the M5: median 1,836 ms against 582 ms). The new sky and the landscape ground cost the most, both per pixel. GitHub's runners reported 7.7 and 11.4 s per frame, so a 10 s wait could not see even one or two frames. The states themselves were reached: the same waits passed locally with SwiftShader.
- **Fix in the check, not in the game:** the five Development Island job definitions ask for half the pixels in each direction (`TIDELAND_QA_PIXEL_SCALE=0.5`, 960 × 540 drawn for the same 1920 × 1080 page). On the M5 this takes the Ultra frame from 1,892 to 648 ms. No assertion was removed or loosened, and three waits for a state that needs several frames are longer (10 to 45 s twice, 30 to 90 s once).
- **A second wait that passed by luck:** before it opens the sample objects, the rendering check waits until the survivor has landed. It allowed 1 mm of movement in 0.35 s. A survivor standing on that slope creeps 2-4 mm/s, so graphics-card runs passed with 0.90-0.97 mm and a software run did not pass at all. The wait now asks for ground contact and less than 10 mm/s. The creep itself is older than v0.19 (v0.18.0: about 0.9 mm/s on its gentler slope) and is v0.20 item G12.
- **What it does not cover:** the pictures these CI jobs store are 960 × 540 upscaled. Full-size visuals were checked on the M5's graphics card.
- **Production:** the switch lives in the QA bridge. The production bundle built with and without it is the same apart from the recorded commit and the file-name hashes.

### Run #405: the same slow frames in three more jobs

[Run #405](https://github.com/rsvora-bit/Tideland/actions/runs/51673357556) on `1293da38` failed in three jobs that did not have the smaller picture yet. All three ran out of time; none reported a wrong state.

| Job | What ran out | Fix in the check |
| --- | --- | --- |
| CP03/CP05 integration | 15 s for the switch to a distant tree picture | half the pixels, waits of 90 s |
| World QA (Testing Mode) | 60 s for one screenshot | half the pixels, 180 s for a screenshot |
| Tree Culling & CP07 | 150 s for a felled tree to land and disappear | half the pixels, 300 s for the fall, other waits 90 s |

A local software run of the vegetation check found one more wait that could end too early: it read the camera every 50 ms and took one slow frame, read several times, for a camera at rest. It now compares at least three drawn frames.

No assertion was removed and the game did not change. The Save job shares the setting. Local software results for these checks are in the table below.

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

Software drawing at half the pixels in each direction, after the fixes for run #405:

| Check | Result |
| --- | --- |
| Island: rendering / vegetation / world | 86 / 114 / 95 pass |
| Island: shared materials / material group 2 | 87 / 324 pass |
| Testing mode: world / save | 41 / 17 pass |
| CP03/CP05, tree culling, CP07 | pass |

## GitHub Actions

| What | Commit | Result |
| --- | --- | --- |
| [Full Release QA](https://github.com/rsvora-bit/Tideland/actions/runs/51690091770) | `439c980e` | 32 of 32 jobs passed. The pull request check then stopped at trailing spaces in one document. |
| [Full Release QA](https://github.com/rsvora-bit/Tideland/actions/runs/51702768907) | `8aac1f27`, the released content | **32 of 32 jobs passed, none skipped** (2026-12-25, 01:35 to 03:27 UTC) |
| [CI on `main`](https://github.com/rsvora-bit/Tideland/actions/runs/51717610403) | `7d6708b1` | passed: 6 jobs ran, 20 long ones are skipped by the routing. The content equals `8aac1f27`. |
| [Release workflow](https://github.com/rsvora-bit/Tideland/actions/runs/51717606306) | tag `v0.19.0` | passed |
| [Pages from `main`](https://github.com/rsvora-bit/Tideland/actions/runs/51717610264) | `7d6708b1` | passed, 2026-12-25 03:52 UTC; it started after the tag and the release existed |

## Release, 2026-12-25

- Pull request [26](https://github.com/rsvora-bit/Tideland/pull/26) merged with a merge commit: `7d6708b1d7024736a965039e7e46a17a0a4151e7`. Its files are identical to the verified candidate.
- Annotated tag `v0.19.0` on that commit; [GitHub Release](https://github.com/rsvora-bit/Tideland/releases/tag/v0.19.0), published 03:36 UTC, marked as latest. Six links to documents in its text were relative and led nowhere; they now point to the files of the tag.
- Checked in the public build on the M5 in a clean browser: the [game](https://rsvora-bit.github.io/Tideland/) reaches the menu and starts a new world without errors or missing files, says v0.19.0 / EA-19.0 and has no QA bridge; the [archive of v0.19.0](https://rsvora-bit.github.io/Tideland/versions/v0.19.0/) and [v0.18.0](https://rsvora-bit.github.io/Tideland/versions/v0.18.0/) open; a new world saved by the public v0.18.0 continues in v0.19.0 with its seed and items; saves of the archive stay apart from those of the game. That old save was minutes old, not a long game.
- The [project website](https://rsvora-bit.github.io/Tideland/project/) names v0.19.0 as the current build, but its first picture and gallery still end at v0.18.0. New pictures are ready on the v0.20 branch and wait for Roman's word, because publishing them changes `main`.

## Not verified

- Frame times on Windows. Roman played it on Windows with an RTX 5060 on 2026-12-24 and reports that everything works. No frame times were recorded.

## Moved to v0.20

- The frame counter with a longer graphics line reaches about 50 px under the fading edge of the compass in a 1280 px window. `menu-fps-qa` reports it.
- Limits listed in the [last hotfix](FINAL-HOTFIX-2.md#known-limits) and the [last package](FINAL-PACKAGE.md#known-limits).
