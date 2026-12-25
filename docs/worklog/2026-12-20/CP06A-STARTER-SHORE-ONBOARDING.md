# CP06-A · Starter shore onboarding

## Scope and implementation

Completed the CP06-A starter-shore and survival-guidance scope in an isolated worktree. The worktree was continued from local commit `c7877be4d82fb37872d94ff29656127473b669b7`; the canonical `T:\Tideland` checkout remained clean at `191b6e3d452c5c6bf64ca50ccac3d63629f70da1` on `dev/v0.19.0-player-experience`.

- The first coastal objective identifies driftwood/trees and wild flax, and shows live progress toward the existing plan recipe using `RECIPES.plan.ingredients`.
- Context hints prioritize one urgent survival need at a time. Hazardous cold takes priority, followed by low water and low food, before routine progression hints.
- Health, water, food, stamina, wetness, and cold/toxic status indicators have localized English and Czech explanatory tooltips and accessible labels. Wetness is accurately described as a weather/world-surface condition, not player hydration.
- Onboarding announcements use a polite status region. Unchanged text is not rewritten on the frequent UI update cycle, preventing repeated assistive announcements and unnecessary DOM updates.
- Layout was adjusted after headed browser QA found a small-screen overlap. At 1280×720 and 1920×1080 the onboarding text remains readable and clear of the hotbar.
- Browser QA entry points now support headed Chrome, language selection, renderer assertions, and isolated output locations. The survival QA uses stable selectors and explicitly targets slot 1.

The changes do not modify save schema, resource yields, crafting recipe costs, balance, world generation, or CP02–CP05 mechanics. No dependency or lockfile changes were made.

## Validation

- At the start of this work, remote `dev/v0.19.0-player-experience` was `191b6e3d452c5c6bf64ca50ccac3d63629f70da1`. GitHub Actions [run #381](https://github.com/rsvora-bit/Tideland/actions/runs/50629591504) was successful. The tiered run skipped some archive and legacy checks.
- Focused onboarding unit suite: 5 tests passed.
- Complete `npm test`: 115 files passed, 909 tests passed, 1 skipped (910 total).
- Production TypeScript check and build: passed.
- QA build with `VITE_TIDELAND_QA=1`: passed. Vite emitted its existing advisory for a large output chunk.
- Starter-shore browser QA on actual RTX 5060, Chrome 159, ANGLE/D3D11: English 13/13 and Czech 13/13. Both languages passed at 1280×720 and 1920×1080. Checks covered a fresh survival world, coastal resource labels and counts, status explanations, urgent-hint priority and stability, resource gathering, plan crafting, consumption effects, and save/reload state. There were no browser errors.
- Hazard QA on the same hardware renderer: English and Czech passed, including wet/cold status and localized cold guidance.
- Survival-loop QA on the same renderer: 4 checks passed for station placement, storage transfer, save/reload of stations and respawn spawn ID, and map waypoint.
- Death/respawn QA on the same renderer: 21 checks passed, including saved dead state, lost pack, respawn, collision-safe spawn, retrieval, and reload without duplication.
- Existing Tech Tree QA: 50 assertions passed with six reloads on `ANGLE (NVIDIA, NVIDIA GeForce RTX 5060 ... Direct3D11)`.
- This was functional/browser validation. No performance benchmark or FPS claim was made.

## Evidence and remaining work

Actual in-game screenshots and raw JSON reports are local, ignored test outputs under `test-results/cp06a-complete-en/` and `test-results/cp06a-complete-cs/`, with additional subsystem reports under `test-results/`. They are intentionally not included in the source commit.

CP06-A is complete against the plan items for readable starter-coast resources, paced contextual help, clear survival-state explanations, and non-obstructive presentation. The broader CP06 checkpoint remains open for its separately scoped progression/POI and other survival-experience work, including CP06-B. No CP06-B implementation is claimed here.

## Integration state

Changes are confined to onboarding/status UI, localized guidance, focused unit/browser QA, package scripts, and this worklog. No push was performed. The canonical checkout, remote branch, and other worktrees were not modified.
