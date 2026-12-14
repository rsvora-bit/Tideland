# Tideland development and release policy

## Active development

- Follow the branch and commit scope requested for the active checkpoint. The current v0.17.0 integration and release preparation belong on `dev/v0.17.0-release-review` (canonical development target `dev/v0.17.0-world-overhaul`). The owner approves specific asset IDs before integration; preserve the selected IDs and record source/license.
- Keep `main`, published tags, GitHub Releases and public Pages deployments unchanged during checkpoint development.
- Keep release metadata at the most recently published version during ordinary development; only bump it in explicit release preparation after the source passes the integration gates. The current public baseline is v0.16.0 Interface & Benchmark 2.0; the v0.17.0 versioned candidate is unpublished and needs its own validation.
- Preserve existing save compatibility, localStorage keys, the five protected save slots, world generation and gameplay balance unless a scoped request explicitly changes them.
- Do not commit generated `site/`, `dist/`, `node_modules/`, screenshots or QA artifacts. Keep review screenshots and local test output under ignored `test-results/` or the task's designated outputs folder.

## Release protocol

Run release steps only when the user requests a release. A direct release instruction is authorization; do not add a separate confirmation step.

1. Validate the exact candidate commit with tests, a production build, browser QA and save-compatibility checks.
2. Integrate the validated commit into `main` without rewriting history.
3. Create and push a new version tag normally (prefer annotated tags). Never move or delete an existing tag; never force push.
4. Verify the GitHub Release, then start a fresh Pages workflow from main if the initial main push preceded tag creation. Do not retry an old build with ambiguous artifacts. Verify the latest site at `https://rsvora-bit.github.io/Tideland/` and its version archive at `https://rsvora-bit.github.io/Tideland/versions/vX.Y.Z/`.
5. Report the verified URLs and commit/tag SHAs. Development branches must not trigger Pages publishing.

The Pages workflow publishes `main` to the latest site and builds valid `vX.Y.Z` tags into immutable archive paths. Archive builds use an isolated localStorage namespace so historical saves cannot collide with latest or other releases.

## Validation and performance

- Preserve existing tests and selectors. Never weaken a test to make an implementation pass.
- Use actual screenshots from a running game for visual review. Mark software-rendered CI as a functional check, not as a hardware performance benchmark.
- Claim before/after performance only from comparable hardware, fixed seed, settings and viewpoint. Otherwise report that no matched hardware measurement was made.
- Keep development-dependency security updates separate from visual redesign checkpoints unless the user scopes them in.

## Operating rules — proposed additions for owner review

Read [Tideland workflow rules](docs/WORKFLOW-RULES.md) and [release checklist](docs/RELEASE-CHECKLIST.md) before acting. These rules supplement the existing policy; use the stricter rule if they conflict. Treat historical checkpoint reports as snapshots, not current state. Do not claim a release is verified until live game and archived URL, website and metadata have been checked. Use connected GitHub tools directly when supported; use local Codex only when local execution or hardware is actually required. Never represent a queued or skipped check as a successful execution.

## Active World Overhaul execution

Read [the delivery plan](docs/V0.17.0-OVERHAUL-PLAN.md) and [Development Island specification](docs/DEVELOPMENT-ISLAND.md) for all v0.17.0 work. The island is a permanent reusable isolated QA fixture using real shared game materials. Do not select or substitute asset IDs for the owner. Never treat island approval as full-world approval: promote each family through the same shared production path only after owner visual review, technical checks and full-world verification. Follow the role split; no release or main edits under ordinary development authorization.

For v0.17.0 material quality, read [Graphics Settings 3.0](docs/GRAPHICS-SETTINGS-3.md). Texture resolution and render scale are separate; never claim Low saves texture memory unless actual map variants and ownership are verified. No candidate asset import before explicit owner ID selection.

## Permanent Development Island — owner decision 2026-12-07

Starting with v0.17.0, keep Development Island directly accessible as a dedicated main-menu entry in every subsequent release. Do not require a normal-world launch, a save slot, or F3 to enter it. Retain the existing F3 entry and Testing Mode. Preserve isolated runtime settings and sticky save protection through launch/reset/exit/failure, and return to the main menu without altering normal slots or settings. This is a forward-only requirement: never rewrite historical tags/releases. The direct entry and browser isolation checks are implemented on `dev/v0.17.0-world-overhaul`; keep them in future release gates. Collect and approve exact material IDs in coherent family batches rather than one CI push per texture; owner visual approval on real island geometry and separate full-world approval remain mandatory.

## Current v0.17 scope — 2026-12-08

Use [the exact owner asset register](docs/asset-selection-v0.17.json) and [rendering overhaul plan](docs/RENDERING-OVERHAUL.md). Lighting, shadows, atmosphere, weather, post processing and water are explicit overhaul work, not only texture/model replacement. Selection does not imply production approval. Preserve existing settings, world identity and isolated saves. CI #209 verified CP27; archive and visual acceptance remain separate gates. Windows offline asset processing and Mac implementation must not overwrite each other's work; cloud edits use an expected head and one coherent package.
