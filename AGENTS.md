# Tideland development and release policy

## Active development

- **Single-development-branch policy (effective from v0.18.0):** Maintain only **one** active development branch per release cycle alongside `main`. All `v0.18.0` checkpoints must be committed directly to the canonical development branch **`dev/v0.18.0-living-world`** (branched directly from released `main` at `f1f2e4ea0bfdaebe1b18a6ddc2b148a9d3f02afe`).
- Do **not** create additional Codex, Antigravity, ChatGPT, review, or QA branches without explicit owner approval.
- Use small, coherent commits for checkpoints. Always verify remote HEAD immediately before pushing; stop on unexpected divergence. Never force-push or rewrite history.
- Keep `main`, immutable release tags (including `v0.7.7`–`v0.17.0` and `archive/branch/*`), GitHub Releases and public Pages deployments unchanged during checkpoint development.
- Keep release metadata (such as `package.json`) at the most recently published version during ordinary development; only bump it in explicit release preparation after the source passes the integration gates. The current published public baseline is **v0.17.0 — World Overhaul** (`main` / `v0.17.0^{commit}` at `f1f2e4ea0bfdaebe1b18a6ddc2b148a9d3f02afe`); **v0.18.0 — Living World** is the active unpublished development cycle.
- The owner approves specific asset IDs before integration; preserve the selected IDs and record source/license.
- Preserve existing save compatibility, localStorage keys, the five protected save slots, world generation and gameplay balance unless a scoped request explicitly changes them.
- Do not commit generated `site/`, `dist/`, `node_modules/`, screenshots or QA artifacts. Keep review screenshots and local test output under ignored `test-results/` or the task's designated outputs folder.

## Agent responsibilities (v0.18.0+)

Only one agent may write to `dev/v0.18.0-living-world` at a time. Follow the role split below and never perform concurrent writes to the same files or branch HEAD:

- **Owner (Roman):** approves scope, exact provider asset IDs, branch exceptions, visual quality on real hardware, full-world appearance and production releases.
- **Antigravity (primary implementation & local/hardware QA):** executes scoped implementation checkpoints, local builds/tests, hardware browser/GPU QA and repository maintenance on `dev/v0.18.0-living-world`; verifies remote HEAD before pushing and stops before unauthorized scope or release actions.
- **Codex (scoped implementation & offline asset processing):** executes assigned local or offline tasks (for example asset processing, compression/LOD and hardware benchmarks) on the same canonical development branch, coordinated sequentially without overlapping writes.
- **ChatGPT (planning, architecture & review):** owns planning, technical specifications, diff/evidence/CI review, documentation updates and supported direct GitHub review operations, without creating separate branches unless owner-approved.
- **Gemini Pro (independent research & audit):** performs read-only independent code, architecture, security, asset-provenance and release-readiness audits and targeted technical research; does not write to branches, tags or releases without explicit owner authorization.
- **Dot (read-only monitoring):** monitors CI, PRs and deployments and reports event/detection times in `Europe/Prague`. Writes require separate explicit one-time authorization pinned to exact SHA, operations and conditions; never duplicates an active release job.
- **GitHub Actions:** executes the three-tier CI (`Quick CI`, `Subsystem QA`, `Full Release QA`) with immutable SHA-verified build artifacts (`prod` and `qa` separated), honest `ci-summary` reporting, and release/Pages deployments. Development branches must not trigger Pages or Release publishing.

## Release protocol

Run release steps only when the user requests a release. A direct release instruction is authorization; do not add a separate confirmation step.

1. Validate the exact candidate commit with **Full Release QA** (`workflow_dispatch` with `tier=full-release` on `dev/v0.18.0-living-world`), including unit tests, separate production (`VITE_TIDELAND_QA=0`) and QA (`VITE_TIDELAND_QA=1`) builds, production QA-bridge exclusion, `material-shared` + all 6 material shards (all 61 profiles), vegetation, rendering, world, save, interface, geometry/collision, legacy `v0.16.0` parity, Tech Tree (49 assertions), project website, and full historical archive compatibility.
2. Integrate the validated commit into `main` without rewriting history.
3. Create and push a new version tag normally (prefer annotated tags). Never move or delete an existing tag; never force push.
4. Verify the GitHub Release, then start a fresh Pages workflow from main if the initial main push preceded tag creation. Do not retry an old build with ambiguous artifacts. Verify the latest site at `https://rsvora-bit.github.io/Tideland/` and its version archive at `https://rsvora-bit.github.io/Tideland/versions/vX.Y.Z/`.
5. Report the verified URLs and commit/tag SHAs. Development branches must not trigger Pages publishing.

The Pages workflow publishes `main` to the latest site and builds valid `vX.Y.Z` tags into immutable archive paths. Archive builds use an isolated localStorage namespace so historical saves cannot collide with latest or other releases.

## Validation and performance

- Preserve existing tests and selectors. Never weaken a test to make an implementation pass.
- Quick CI and Subsystem QA never replace mandatory **Full Release QA** before publication. Skipped jobs are never counted as passes.
- Ordinary dev pushes/PRs use `cancel-in-progress: true` in their own concurrency group; `main` and `workflow_dispatch` `tier=full-release` runs use a protected lock group (`cancel-in-progress: false`) so unrelated dev pushes cannot cancel final release validation.
- Use actual screenshots from a running game for visual review. Mark software-rendered CI (SwiftShader) as a functional check, not as a hardware performance benchmark.
- Claim before/after performance only from comparable hardware, fixed seed, settings and viewpoint. Otherwise report that no matched hardware measurement was made.
- Keep development-dependency security updates separate from visual redesign checkpoints unless the user scopes them in.

## Operating rules

Read [Tideland workflow rules](docs/WORKFLOW-RULES.md), [release checklist](docs/RELEASE-CHECKLIST.md) and [v0.18.0 Living World plan](docs/V0.18.0-LIVING-WORLD-PLAN.md) before acting. These rules supplement the existing policy; use the stricter rule if they conflict. Treat historical checkpoint reports as snapshots, not current state. Do not claim a release is verified until live game and archived URL, website and metadata have been checked. Use connected GitHub tools directly when supported; use local execution when repository files, hardware or unavailable capabilities are actually required. Never represent a queued or skipped check as a successful execution.

## Permanent Development Island — owner decision 2026-12-07

Starting with v0.17.0, keep Development Island directly accessible as a dedicated main-menu entry in every subsequent release. Do not require a normal-world launch, a save slot, or F3 to enter it. Retain the existing F3 entry and Testing Mode. Preserve isolated runtime settings and sticky save protection through launch/reset/exit/failure, and return to the main menu without altering normal slots or settings. This is a forward-only requirement: never rewrite historical tags/releases. The direct entry and browser isolation checks were introduced in v0.17.0 (`dev/v0.17.0-world-overhaul`, now released in `main` at `v0.17.0`); keep them in future release gates. Collect and approve exact material IDs in coherent family batches rather than one CI push per texture; owner visual approval on real island geometry and separate full-world approval remain mandatory.

## Historical v0.17.0 World Overhaul reference (published baseline)

`v0.17.0 — World Overhaul` is published on `main` (`f1f2e4ea0bfdaebe1b18a6ddc2b148a9d3f02afe`, tag `v0.17.0`); its former development branches (`dev/v0.17.0-world-overhaul`, `dev/v0.17.0-release-review` and related feature/QA branches) were consolidated and removed during CP00 after verified backup, and obsolete branch-specific CP28 workflows were retired into `tideland-ci.yml` routing during CP01. The documents below remain applicable as baseline specifications and forward-only guardrails where they do not conflict with v0.18.0 policy:

- [v0.17.0 delivery plan](docs/V0.17.0-OVERHAUL-PLAN.md) and [Development Island specification](docs/DEVELOPMENT-ISLAND.md): Development Island remains the permanent isolated QA fixture using real shared game materials. Never treat island approval as full-world approval; promote each family through the same shared production path only after owner visual review, technical checks and full-world verification.
- [Graphics Settings 3.0](docs/GRAPHICS-SETTINGS-3.md): texture resolution and render scale remain separate; never claim Low saves texture memory unless actual map variants and ownership are verified. No candidate asset import before explicit owner ID selection.
- [Exact owner asset register](docs/asset-selection-v0.17.json) and [rendering overhaul plan](docs/RENDERING-OVERHAUL.md): lighting, shadows, atmosphere, weather, post processing and water remain explicit rendering domains; selection does not imply production approval. Preserve existing settings, world identity and isolated saves. Historical snapshot note: CI #209 verified CP27 during v0.17.0 development.
