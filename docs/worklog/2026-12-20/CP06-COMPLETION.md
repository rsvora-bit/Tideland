# CP06 · Survival Experience & First 30 Minutes

## Integration basis

At the start of this continuation, `origin/dev/v0.19.0-player-experience` was `c40f22b8edab3fe5d1f1ddbe98423267f209b5cc`. It included Claude Code's CP03-B held-rock implementation and approval record. Those commits were retained unchanged.

CP06-A was carried over in order from local commits `c7877be` and `788162f`, yielding rebased local commits `bd876ec` and `031ca30` on top of the current remote. The original CP06-A worktree and its commits remain intact. All additional work is in the detached `T:\Tideland-worktrees\cp06-complete` worktree. No shared branch, save, tag, release, or remote ref was changed.

## CP06-A

- Starter shore guidance identifies driftwood/trees and wild flax, shows live progress toward the existing plan recipe, and hands off to crafting.
- Contextual prompts prioritize one urgent survival need at a time. Health, water, food, stamina, wetness, and cold/toxic status indicators have English/Czech explanations. Wetness is correctly distinguished from player hydration.
- Hint announcements do not rewrite unchanged text every UI tick. Layout checks found no overlap with hotbar or vitals at 1280×720 or 1920×1080.
- No changes to recipe costs, resource yield, balance, world generation, or save schema.

## CP06-B

- Recipe details now expose separate workbench and research requirements. Material rows state carried/required quantities and readiness. Disabled craft controls retain their existing gate behavior.
- Workbench guidance reflects the existing five-metre range and nearest available workbench level. The rule is named once and the runtime gate still uses the same range and tier logic.
- World interaction prompts identify field salvage and sealed caches, their POI, slot occupancy, and the access-card requirement. Opened container panels distinguish field salvage, sealed cases, and lost packs and show their POI and occupied slots.
- Tech Tree cards show prerequisite names, with English/Czech node labels. Tier navigation supports direct jumps, updates the current location for assistive technology, and respects reduced-motion preference.
- Added a CP06 progression browser test and focused tests for workbench proximity and localized POI/research labels.

## Validation evidence

All browser checks below used headed Chrome and the actual `ANGLE (NVIDIA, NVIDIA GeForce RTX 5060 ... Direct3D11)` renderer. QA used isolated browser contexts and slot 1 in those temporary contexts.

| Check | Result |
| --- | --- |
| CP06-B progression and POI QA | English 8/8, Czech 8/8 |
| CP06-A starter shore QA | English 13/13, Czech 13/13 |
| Hazard feedback | English and Czech passed |
| Survival loop, station placement/storage/save/map | 4 checks passed |
| Death, lost pack, respawn, retrieval and reload | 21 checks passed |
| Full Tech Tree QA | 50 assertions passed, 6 save reloads |
| Complete unit suite | 117 files passed, 918 tests passed, 1 skipped (919 total) |
| Production TypeScript check/build | Passed |
| Explicit QA build (`VITE_TIDELAND_QA=1`) | Passed |

Both builds retain the existing Vite advisory for the large main chunk. No performance benchmark was run and no FPS result is claimed.

Screenshots and raw JSON are local ignored outputs under `test-results/cp06-complete-en/` and `test-results/cp06-complete-cs/`. The local QA server was stopped after validation.

## State and remaining scope

CP06-A and CP06-B plan items are implemented and covered. The existing crafting, station, loot, research, save and death systems remain authoritative. CP06 does not change item economy, recipes, save schema, or world generation. CI has not been run on the local candidate because no push was requested.
