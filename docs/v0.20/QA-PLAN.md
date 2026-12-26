# QA plan for v0.20

## For each change

| Kind | Required |
| --- | --- |
| Rules | unit test of the rule and of its edge; random test where many combinations exist |
| New item | names in both languages, icon, model, source, use, save and load, `item-catalog.mjs --check` |
| New station | place, use, damage, remove, save in the middle of work, load |
| New piece | sockets both ways, collision, support, three grades, damage |
| Something seen | pictures from the game at fixed cameras, before and after, opened and looked at |
| Interface | Czech and English at 1280, 1920 and 2560 px, keyboard |

Existing tests are not changed only to pass. A changed rule is named in the commit.

## Saves

Copies of real saves from v0.9 to v0.19 plus the 400-piece base. After loading: same pieces, items, stations, queues, land, research and markers. Load → save → load gives the same file. A save of v0.20 opened in v0.19 does not have to work; the archive page says so.

## Performance

Budgets of v0.19 stay: High on the M5 GPU p95 14.5 ms (preliminary limit approved by Roman; 12.5 ms is the reference), the other profiles unchanged. Measured in the spawn, forest, coast and the 400-piece base, Quick and Cinematic, VSync on and off. **First task: write down frame times of the RTX 5060 for the released v0.19.0; they are missing.**

| Limit of v0.20 | Value |
| --- | --- |
| Placement check at 400 pieces | under 1 ms |
| Extra draw calls of the 400-piece base | at most 60 |
| Save after 1,000 felled trees | under 5 MB larger |
| Sky reflection | under 0.3 ms GPU p95 on the M5 |

## Island suites in software

The runners have no graphics card. The island suites draw at half pixel scale (`TIDELAND_QA_PIXEL_SCALE=0.5`, QA builds only). New zones on the island make them slower: after each new zone compare their time with the last run, and split a shard before it comes near its limit.

## Stages

Roman's rule of 2026-12-25: the long Full Release QA does not run after every fix, document or small visual change.

1. Each fix: only the tests that belong to it, types, the production build, and the reported problem tried in the real game. Quick CI runs by itself after a push and stays as it is.
2. End of a stage: all unit tests, browser suites of the touched parts, a comparison of pictures, ten minutes of real play.
3. Final candidate: Full Release QA **once**, when every agreed change is in and Roman has approved the looks. If it fails, repair the cause and check the parts it touches again. A skipped or unfinished job is not a success. Nothing is released without a complete valid run on the released commit.
4. Roman's playtest on Mac and Windows, then the release protocol of [AGENTS.md](../../AGENTS.md).

## The start of the game

`npm run test:arrival` plays with the normal controls on any build, also on the published one: waking, getting up with the hands on the ground, a rock, a strike, a torch, swimming, a loaded save and a lost model file. `TIDELAND_QA_PART=start` ends after getting up. It needs a full Chromium in `CHROME_BIN`; the small headless one cannot lock the mouse.

## Approval of looks

`not started → modelled → in game (opt-in) → ready for review → approved` or `rejected`. Only Roman approves. Until then the production build must not hold the file: `npm run verify:world-art-production-assets`.

## Time limits of the island test

Full Release QA run 51857239124 (`d959db4e`) had five failures in `development-island-qa.mjs`, all of them time limits on the software renderer: three starts over 360 s and two clicks over 45 s. The start itself is hardly slower: on the M5 with SwiftShader, one run each, the menu was there after 43.6 s in v0.19.0 and after 45.5 s now. The test now waits 600 s for a start and 90 s for a click. What it checks is unchanged. Whether that is enough on the CI machines will show in the run on the final candidate.
