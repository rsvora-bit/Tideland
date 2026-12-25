# Quality pass and test record of v0.20

2026-12-25, MacBook with Apple M5, Chrome on Metal, QA build of the working copy on top of `a3301425`. v0.20 is not released. Numbers come from runs of this day; raw files are in `test-results/v020` and are not in the repository.

## Looked at and corrected

All 107 items were photographed on the ground, 54 with a hand model in the hand and 26 standing ([gallery](../GALLERY.md)).

| Found | Done |
| --- | --- |
| Both plate vests showed only the inside through the neck when held | leaned back, the plates face the player; hand pack exported again |
| No herbs and no mushrooms on the Development Island | three of each in yard B, and a check for all ten sources and ten containers |
| Herbs were listed as solid things in the test listing | counted as plants; the check that nothing grows through a rock now covers them |
| The glass pane on the ground looks milky from above | left: the same glass is in approved lamps and bottles, see the backlog |

## From an empty world to the last workshop

`scripts/qa/gameplay/whole-chain-qa.mjs`, 31 of 31: all 14 research nodes bought at their bench, all 72 recipes made, 25 stations put down with the mouse, their windows opened, then saved, reloaded and continued with the same stations, research and pack. **The script hands out the material**, only of kinds a player can have by then; it does not show how long gathering takes. The wall lamp is not placed here, it needs a wall. Playing without help is covered for the [first half hour](FIRST-HALF-HOUR.md) only.

## Tests

| Suite | Result |
| --- | --- |
| Unit tests | 1,551 passed |
| Types | clean |
| Containers and cooking | 12 of 12 |
| Solid world | 4 of 4 |
| Weather and water | 12 of 12 |
| Map | 32 of 32 |
| Development Island yards | 11 of 11 |
| Lake and stream | 5 of 5 |
| Same world as before, three seeds | 24 of 24 |
| Base of 400 pieces | 3 of 3 |
| Door lock, building grades, raiding, recycler, station switch, power, death and respawn | passed |

Death and respawn ran into a time limit once while two browsers and a build shared the computer; three runs after it passed.

**CI:** pushes to this branch run Quick CI and the production build only. The browser suites are skipped there, so they are not proven on CI. Full Release QA of the later state is in the [second pass](SECOND-PASS.md#full-release-qa).

## Speed, High on the M5, nothing else running

| Run | GPU p50 / p95 ms | Draw calls | Menu ready ms | Result |
| --- | --- | --- | --- | --- |
| Limit | 11.5 / 14.5 (preliminary) | 550 | 5,500 | |
| with fish and lake code | 10.32 / 11.91 | 442 | 4,781 | pass |
| right after the test suites | 10.43 / 11.97 | 442 | **5,539** | **fail, menu 39 ms over** |
| after a pause, 1 | 9.82 / 10.67 | 443 | 4,922 | pass |
| after a pause, 2 | 10.09 / 10.80 | 443 | 4,775 | pass |
| after a pause, 3 | 9.99 / 11.70 | 442 | 4,750 | pass |

In the failed run every step of the start was slower by about a sixth; the computer had just finished the tests. The reserve is still small. No limit was changed. There are no numbers for the RTX 5060.

## Not done

- Single vehicles between the places. (Hand models of the 53 materials and kits, optional upkeep, new places and rivers came later: [second pass](SECOND-PASS.md).)
- Reworked items have new looks; planned changes of their function are only partly done.
- Limits for the size of a save are not measured.
- Nobody but the agent has looked at the new models. Roman's approval is open.
