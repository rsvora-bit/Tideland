# Tideland development and release policy

## Active development

- **Single-development-branch policy (effective from v0.18.0):** Maintain only **one** active development branch per release cycle alongside `main`. All `v0.20.0` checkpoints must be committed directly to the canonical development branch **`dev/v0.20.0-world-survival-overhaul`** (branched from released `main` at `7d6708b1d7024736a965039e7e46a17a0a4151e7`, tag `v0.19.0`). The former branches `dev/v0.19.0-player-experience` and `dev/v0.18.0-living-world` are historical (released as `v0.19.0` and `v0.18.0`) and no longer receive checkpoints.
- Do **not** create additional Codex, Antigravity, ChatGPT, review, or QA branches without explicit owner approval.
- Use small, coherent commits for checkpoints. Always verify remote HEAD immediately before pushing; stop on unexpected divergence. Never force-push or rewrite history.
- Keep `main`, immutable release tags (including `v0.7.7`–`v0.17.0` and `archive/branch/*`), GitHub Releases and public Pages deployments unchanged during checkpoint development.
- Keep release metadata (such as `package.json`) at the most recently published version during ordinary development; only bump it in explicit release preparation after the source passes the integration gates. The current published public baseline is **v0.19.0 — Player Experience** (tag `v0.19.0` → `7d6708b1d7024736a965039e7e46a17a0a4151e7`, the merge commit on `main`); **v0.20.0 — World & Survival Overhaul** is the active unpublished development cycle ([plan](docs/V0.20.0-WORLD-SURVIVAL-OVERHAUL-PLAN.md)).
- The owner approves specific asset IDs before integration; preserve the selected IDs and record source/license.
- Preserve existing save compatibility, localStorage keys, the five protected save slots, world generation and gameplay balance unless a scoped request explicitly changes them.
- Do not commit generated `site/`, `dist/`, `node_modules/`, screenshots or QA artifacts. Keep review screenshots and local test output under ignored `test-results/` or the task's designated outputs folder.

## Agent responsibilities (v0.19.0+)

Roman owns scope, visual approval, branch exceptions and releases. Assignments below are defaults; Roman may delegate any scoped task to another agent. Coordinate one writer at a time on the canonical branch and overlapping files. Isolated local prototypes may proceed in parallel when explicitly assigned, with no shared-branch writes.

| Agent | Primary strengths and responsibilities |
| --- | --- |
| Claude (chat) | Technical advice, architecture, planning and independent review. |
| Claude Code | macOS/M5 implementation and QA, Blender rigs and animation, original 3D assets, procedural textures and visual polish. Current focus has been CP03 viewmodels; proposed future work includes CP04 audio and CP07 graphics. Validate visual candidates in the running game. |
| Codex | Windows/RTX 5060 implementation and hardware QA, movement/physics, automated tests, debugging, performance comparisons and integration. Also implement scoped code and CI fixes directly on GitHub when local execution is unnecessary. Current focus has been CP02 and validation. |
| ChatGPT | Technical direction, checkpoint planning, independent review of diffs and evidence, documentation and scoped GitHub changes when assigned. |
| Gemini | Research and design options for upcoming checkpoints, independent read-only audits and feasibility review. Treat proposals as unverified until tested. |
| Antigravity | Local implementation and hardware/asset QA when explicitly assigned. Coordinate handover before shared-branch writes. |
| Dot | Read-only monitoring of CI, PRs and deployments, with event and detection times in Europe/Prague. Writes require separate explicit one-time authorization pinned to exact SHA, operations and conditions. |

Only one agent may write the canonical development branch at a time. Verify remote HEAD before pushing, integrate against the latest authorized base, and preserve other agents' work. GitHub Actions provides Quick CI, Subsystem QA and Full Release QA with separate verified production/QA artifacts. Development pushes must not publish releases or Pages.

## Commit attribution

Credit actual AI contributions in commit messages using GitHub co-author trailers. Preserve the configured human Git author identity. Add only the trailers for agents that contributed, for example:

```text
Co-authored-by: Codex <noreply@openai.com>
Co-authored-by: Claude <noreply@anthropic.com>
```

Include the trailer in the final paragraph of each relevant commit message. Do not rewrite existing commits just to add attribution. Attribution does not imply autonomous approval or release authorization.

The v0.20.0 branch and release policy above takes precedence over obsolete v0.18.0 and v0.19.0 branch names in historical workflow documents. Consult current remote state for checkpoint status; role assignments do not imply completion.

## Release protocol

Run release steps only when the user requests a release. A direct release instruction is authorization; do not add a separate confirmation step.

1. Validate the exact candidate commit with **Full Release QA** (`workflow_dispatch` with `tier=full-release` on the active development branch, currently `dev/v0.20.0-world-survival-overhaul`), including unit tests, separate production (`VITE_TIDELAND_QA=0`) and QA (`VITE_TIDELAND_QA=1`) builds, production QA-bridge exclusion, `material-shared` + all 6 material shards (all 61 profiles), vegetation, rendering, world, save, interface, geometry/collision, legacy `v0.16.0` parity, Tech Tree (49 assertions), project website, and full historical archive compatibility.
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

Read [Tideland workflow rules](docs/WORKFLOW-RULES.md), [CI and test infrastructure guide](docs/CI-TEST-INFRASTRUCTURE.md), [release checklist](docs/RELEASE-CHECKLIST.md) and [v0.19.0 Player Experience plan](docs/V0.19.0-PLAYER-EXPERIENCE-PLAN.md) before acting ([v0.18.0 Living World plan](docs/V0.18.0-LIVING-WORLD-PLAN.md) is historical). These rules supplement the existing policy; use the stricter rule if they conflict. Treat historical checkpoint reports as snapshots, not current state. Do not claim a release is verified until live game and archived URL, website and metadata have been checked. Use connected GitHub tools directly when supported; use local execution when repository files, hardware or unavailable capabilities are actually required. Never represent a queued or skipped check as a successful execution.

## Permanent Development Island — owner decision 2026-12-07

Starting with v0.17.0, keep Development Island directly accessible as a dedicated main-menu entry in every subsequent release. Do not require a normal-world launch, a save slot, or F3 to enter it. Retain the existing F3 entry and Testing Mode. Preserve isolated runtime settings and sticky save protection through launch/reset/exit/failure, and return to the main menu without altering normal slots or settings. This is a forward-only requirement: never rewrite historical tags/releases. The direct entry and browser isolation checks were introduced in v0.17.0 (`dev/v0.17.0-world-overhaul`, now released in `main` at `v0.17.0`); keep them in future release gates. Collect and approve exact material IDs in coherent family batches rather than one CI push per texture; owner visual approval on real island geometry and separate full-world approval remain mandatory.

## Historical v0.17.0 World Overhaul reference (published baseline)

`v0.17.0 — World Overhaul` is published on `main` (`f1f2e4ea0bfdaebe1b18a6ddc2b148a9d3f02afe`, tag `v0.17.0`); its former development branches (`dev/v0.17.0-world-overhaul`, `dev/v0.17.0-release-review` and related feature/QA branches) were consolidated and removed during CP00 after verified backup, and obsolete branch-specific CP28 workflows were retired into `tideland-ci.yml` routing during CP01. The documents below remain applicable as baseline specifications and forward-only guardrails where they do not conflict with v0.18.0 policy:

- [v0.17.0 delivery plan](docs/V0.17.0-OVERHAUL-PLAN.md) and [Development Island specification](docs/DEVELOPMENT-ISLAND.md): Development Island remains the permanent isolated QA fixture using real shared game materials. Never treat island approval as full-world approval; promote each family through the same shared production path only after owner visual review, technical checks and full-world verification.
- [Graphics Settings 3.0](docs/GRAPHICS-SETTINGS-3.md): texture resolution and render scale remain separate; never claim Low saves texture memory unless actual map variants and ownership are verified. No candidate asset import before explicit owner ID selection.
- [Exact owner asset register](docs/asset-selection-v0.17.json) and [rendering overhaul plan](docs/RENDERING-OVERHAUL.md): lighting, shadows, atmosphere, weather, post processing and water remain explicit rendering domains; selection does not imply production approval. Preserve existing settings, world identity and isolated saves. Historical snapshot note: CI #209 verified CP27 during v0.17.0 development.

## Cross-chat handover

Before planning or acting, read [docs/CHAT-HANDOVER.md](docs/CHAT-HANDOVER.md) on the active development branch. At the end of a coherent work package, update its snapshot and handoff with the actual SHA, validation, limitations, next owner and owner decisions. Keep detailed evidence in worklogs. Include the update in the next authorized commit; avoid a separate push during another agent's CI. Recheck live state on every new chat.
