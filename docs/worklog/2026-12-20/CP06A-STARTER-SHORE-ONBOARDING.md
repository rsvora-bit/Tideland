# CP06-A · Starter shore onboarding

## Scope

Implemented one focused CP06-A gap on an isolated worktree based on `191b6e3d452c5c6bf64ca50ccac3d63629f70da1`. The first survival hint now shows live progress toward the existing building-plan recipe. It reads the current inventory and derives both targets from `RECIPES.plan.ingredients`. No tutorial state is persisted and the save schema, resource yields, crafting recipe, world generation, and CP02–CP05 mechanics are unchanged.

The ready state now gives a clear localized hand-off to crafting. More advanced, existing context hints retain their current priority.

## Validation

- Remote branch was `dev/v0.19.0-player-experience` at `191b6e3d452c5c6bf64ca50ccac3d63629f70da1` when this isolated worktree was created. GitHub Actions run [#381](https://github.com/rsvora-bit/Tideland/actions/runs/50629591504) completed successfully. Its tiered run skipped some archive and legacy checks.
- Focused unit tests: 3 passed.
- Full Vitest suite: 115 files passed, 907 tests passed, 1 skipped (908 total).
- Production TypeScript check and build: passed.
- Explicit QA build with `VITE_TIDELAND_QA=1`: passed. Vite retained its existing large-chunk advisory.
- Headed Chrome survival QA at 1280×720: English 4/4 and Czech 4/4. Both used the real `ANGLE (NVIDIA, NVIDIA GeForce RTX 5060 ... Direct3D11)` renderer. A fresh isolated browser context started a normal survival world, gathered actual world nodes, confirmed the displayed progress against inventory, and reached the crafting hand-off. Both runs reported zero console/page errors.
- Screenshots and raw browser reports are local ignored QA outputs. English: `test-results/cp06a-starter-shore/`. Czech: `test-results/cp06a-starter-shore-cs/`. The isolated context was closed after each run and the dev server was stopped.

## Remaining CP06-A work

This commit addresses only the starter-material progress cue. It does not claim to finish CP06-A. The wider checkpoint still needs review and prioritization for first-minute coastal orientation, legibility of nearby resources and first goals, non-intrusive contextual help, and clearer hunger, thirst, wetness, and cold state explanations. Those items were intentionally left untouched to avoid widening this change.

## Integration

No push was performed. The patch is confined to the onboarding helper, its unit/browser QA, the package script, and this worklog. Browser QA uses the existing QA bridge to invoke harvesting on a fresh isolated world, so this validates game rendering and live inventory-derived guidance without touching player saves.
