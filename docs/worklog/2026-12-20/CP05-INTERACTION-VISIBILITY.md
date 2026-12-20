# CP05 — interaction target visibility regression

## Finding

`InteractionSystem.update()` raycasts registered targets and occluders. Three.js raycasting can return a child mesh even when one of its parent groups is hidden. The previous selector checked only `hit.object.visible`, so a station or item below a hidden parent could remain interactable through the crosshair. The same issue could let a hidden occluder block a visible target.

## Change

Target and occluder intersections now require the hit mesh and each ancestor up to the scene root to be visible. This does not change ray distances, interactable range, IDs, interaction callbacks, save data, world generation, or balance.

## Evidence

- Regression test `does not select a visible mesh below a hidden parent` failed on the old implementation by returning `hidden-station` instead of `null`.
- After the fix, the focused suite covers hidden parent targets, hidden nearer siblings, hidden-parent occluders, ordinary routing, manual subsystem dispatch, and Full Release routing. **26/26 passed**.
- Complete local unit suite: **119 files passed, 932 passed, 1 skipped (933 total)**.
- `npx tsc --noEmit`: passed.
- Production `npm run build` (`VITE_TIDELAND_QA=0`): passed. Existing large-bundle advisory remains.
- No browser QA or performance benchmark was repeated. This is a raycast visibility contract with direct regression coverage; existing harvesting QA evidence remains unchanged.

## Limits

This verifies the generic selector behavior used by registered world targets. It does not claim a new full-world screenshot pass or hardware-performance result.
