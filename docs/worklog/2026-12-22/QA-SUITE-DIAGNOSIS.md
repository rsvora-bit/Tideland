# Diagnosis of four failing QA suites

Date: 2026-12-22. Apple M5, ANGLE Metal, QA builds. Not pushed, no RTX or CI run.
Compared: dev `c1cd6e9d`, candidate `e89bc17b`, and the current candidate `eab9e6ca` (which only adds the foliage and viewmodel patch).

## Result

| Suite | dev | Candidate | Cause | Fix |
| --- | --- | --- | --- | --- |
| polish-qa | Passes 70/70 unchanged in a suitable browser | Fails | Environment + outdated step + **game bug** | Both patches |
| camera-fov-qa | Fails | Fails | Outdated test | `qa-suites.patch` |
| building-grades-qa | Passes 13/13 | Passes 13/13 | Environment | `qa-suites.patch` (clear error, URL) |
| polish-settings-qa | Fails | Fails | Outdated test | `qa-suites.patch` |

With both patches on `eab9e6ca`: polish-qa 70/70, camera-fov 43 checks and 18 comparisons, building-grades 13/13, polish-settings pass. The updated camera-fov and polish-settings suites also pass on dev. The updated polish-qa is for the candidate only, because Escape behaves differently on dev.

## Game bug: aim passes through V4 building pieces

A player standing at a closed V4 door and aiming at its centre gets no prompt, and E does nothing. Dev is not affected.

- Cause: `StructureRenderer.add()` replaces the procedural piece with the V4 model and throws away the invisible solid volume that `make('door')` provides. The V4 planks have real gaps, and one is in the middle of the door.
- Suite evidence: with screenshots, polish-qa stopped at "E opens restored door" in 5 of 5 candidate runs with the Escape step updated; dev passed 3 of 3. The dump showed pointer locked, player in place, `interaction: null`. One candidate run without screenshots passed, so a single pass does not clear it.
- Aim map (11 heights, 13 columns): on dev every point on the leaf hits. On the candidate the centre column misses at 7 of 10 heights that hit elsewhere, and the lowest row misses completely.
- Walls have the same gap: the hammer misses one of 31 columns at all 6 heights; dev misses none.
- Shots and wildlife sight lines ray-cast against the same objects (`GameApp.ts`), so they can probably pass through the gaps too. This was read from the code, not tested in play.

Fix: `structure-ray-volume.patch` keeps the solid procedural piece as an undrawn ray volume under each V4 piece. Aim maps for door and wall then match dev exactly. New test `structure-ray-volume.test.ts` fails without the fix. Memory cost of the kept geometry was not measured.

## Environment

1. **Headless shell refuses pointer lock.** Clicks then only request the lock, so gathering and the hammer never start. This caused the earlier polish-qa ("LMB gathering") and building-grades (`.hammer-overlay`) failures on both builds.
2. **Installed Chrome in headless mode exits by itself after about 32 s**, exit code 0, even on `about:blank`. Not a game crash. Why it exits was not established.
3. **A headed window started in the background gets no pointer lock** because it is not focused.

Use Playwright's full Chromium. It grants the lock and stayed up for runs of over 90 s:

```bash
CHROME_BIN="$HOME/Library/Caches/ms-playwright/chromium-1243/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing" TIDELAND_QA_ANGLE=metal TIDELAND_QA_URL=http://127.0.0.1:4173/ node scripts/qa-server.mjs --mode=vite --port=4173 -- node scripts/qa/ui/polish-qa.mjs
```

## Outdated test steps

- **polish-qa:** expects Escape in the inventory to open the pause menu. The v0.19 UI returns to the game by design (`V0.19.0-UI-CANDIDATE-HANDOFF.md`). The step now expects that.
- **camera-fov-qa:** expects the slider to be converted to horizontal degrees (75 -> 46.69). The game uses vertical degrees on purpose (`FirstPersonProjection.ts`; `docs/archive/POLISH-STATUS-through-f00dc91.md` records the restored behaviour). Also outdated: menu labels, save-slot step, generation-1 coordinates, sprint offset (now 0.85), the torch as a "still" item although it sways, and the new leave confirmation.
- **polish-settings-qa:** looks for `03 SETTINGS` and `01 NEW GAME`; Settings is now item 05. It also uses the old `sensitivity` key (now `sensitivityX`) and skips the save-slot dialog.
- camera-fov, building-grades and polish-settings had port 5173 fixed in the code. All four now accept `TIDELAND_QA_URL`, `CHROME_BIN` and `TIDELAND_QA_HEADED=1`.

No assertion was dropped. The FOV and Escape expectations changed to the current design, as listed above. None of the four suites is run by the CI workflows, which is why they went stale unnoticed.

## Steps for Codex

1. `git apply docs/worklog/2026-12-22/structure-ray-volume.patch`: release blocker, separate commit.
2. `git apply docs/worklog/2026-12-22/qa-suites.patch`: test-only, separate commit.
3. Run the four suites with the browser above, then consider adding them to CI.
4. `c3d1fc3c` (audio opened while loading) is still missing from `eab9e6ca`.

Both patches were made against `e89bc17b` and apply cleanly to `eab9e6ca`.
