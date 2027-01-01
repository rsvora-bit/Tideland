# v0.22.0: state of the candidate

**State: BLOCKED.** The code is finished. Three things are missing, and none of them is a known fault of the game:

1. **Full-release CI: PENDING.** It never ran on this candidate. `gh workflow run tideland-ci.yml --ref dev/v0.22.0-outpost-fauna-2 -f tier=full-release`
2. **Date of the release.** It is not known, so the sources still say 0.21.0, as the rules of the repository ask for an unreleased version. `node scripts/prepare-release.mjs YYYY-MM-DD` sets package.json, package-lock.json, GAME_VERSION, build, changelog, README and notes at once and verifies them. Rehearsed in a copy: metadata verification passes, and types are clean. Run the full-release CI on the commit after this step.
3. **Approval by Roman**, with a playtest in a window ([PLAYTEST.md](PLAYTEST.md)). Nobody has judged look and sound yet.

## Candidate

- Finished code before this document: `a29a803dcaa51231d4d5b3207faeb08207dcd9ff`. The game itself is that of `d7684f64a724295c29fd6ee57402a973e532bdf2`; the later commit changes only a check of the website.
- Branch `dev/v0.22.0-outpost-fauna-2`. Not merged, not tagged, not published.

## The hotfix brief

| Area of [HOTFIX-CLAUDE.md](HOTFIX-CLAUDE.md) | State |
| --- | --- |
| Trees, storms, Toolbox, containers, doors, glass, materials | done |
| Entrance of the metro from afar | done, benchmark scene `metro-entrance-far` |
| Deep metro: whole map, Harbor, older stations, six islands, two tracks with walls between | done; in 2 of 36 worlds only one of both older stations is joined, because the bend would be too sharp |
| Uneven gravel below, beside and between the tracks | done |
| Islands with trees, animals and a small camp; entrances and halls | done |
| Every pass over all sections in each frame | measured: under 0.1 ms, no index added |
| `finish()` without a time limit, loading on a fast ride | measured: never used in 45 s of riding, all frames under 16.9 ms; no change |
| Spare routes and bends | 36 worlds: tightest bend 46.2 m, spare route never used |
| Version in the benchmark | fixed; the run below is stored as 0.22.0 with its commit |

Changes of the whole version: [CHANGELOG](../../CHANGELOG.md), [release notes](../releases/v0.22.0.md).

## Checks

| Check | Result |
| --- | --- |
| [Quick CI on `d7684f64`](https://github.com/rsvora-bit/Tideland/actions/runs/53192523120) | success: validation and production build; the other jobs belong to the full tier and were skipped |
| Unit tests, this PC | 2429 passed, 1 skipped, 1 over its time limit while other work ran (`fish-life`); it passes alone |
| Types, production build, no QA hooks in it | pass |
| Ride through the deep metro `deep-ride-v22-qa.mjs` | 4/4 |
| Doors and switches of the deep Harbor station | 4/4; all nine stations on 31 December |
| Map `map-rail-qa.mjs` | 20/20 |
| Save of v0.21.0 opened, played on and saved | 9/9 |
| World of revision 14 | 4/4 |
| Website: three checks | pass |
| Links in README, changelog, notes and docs/v0.22 | all local ones exist |
| Full-release CI | **PENDING** |

Game checks ran on an RTX 5060 in a browser without a window.

## Benchmark

53 of 53 scenes valid on `d7684f64`, High, 1920×1080, one run: 107 FPS in the slowest scene, lowest 1% low 41 FPS. Against the state before the hotfix the average is 6.7 % lower and 1% low 9.7 % higher. Table and conditions: [PERFORMANCE.md](PERFORMANCE.md). GPU times: not available. macOS: **PENDING**. In a window with VSync on this commit: **PENDING**.

## Known problems

- First start 31 to 35 s until the world is ready, v0.21 needs 23 s.
- Felling and Mining has one frame of 60 ms; the cause is not known.
- One hitch of about 0.1 s at the first visit to the pier of the Harbor.
- Worlds from earlier versions do not get the new places; this is on purpose.
- Roman saw the Toolbox stop the game for 2 s on Ultra, 2560×1369. The cause found was fixed (1.7 s to 0.04 s in the test); he has not confirmed it.

## Launcher

Separate repository, `main` at `af984605`, published v0.8.0. Play needs an installed version, the speed shown is measured from received bytes, and own graphics of the installer are there. Downloads over Git end only when nothing arrives for three minutes; that is in `main` and not released yet.

**SmartScreen: blocked by a missing certificate.** Windows installers have no publisher signature, so Windows may warn. A certificate was turned down because of its price. Updates inside the launcher stay signed. No protection is switched off. Installing the released v0.8.0, the update from v0.7.0 and the Mac version were not tried.
