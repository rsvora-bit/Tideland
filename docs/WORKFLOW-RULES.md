# Tideland workflow rules

Current baseline is v0.21.0, with active development on `dev/v0.22.0-outpost-fauna-2`. Follow [AGENTS.md](../AGENTS.md) and [CHAT-HANDOVER.md](CHAT-HANDOVER.md) for current branch policy and release decisions. The v0.18-specific rules below are historical and do not assign work to those branches. Update the handover at coherent work-package boundaries in the next authorized commit.

Active policy updated for **v0.18.0 — Living World** (CP00–CP01, 2026-12-14). Baseline established on 2026-12-07; existing [AGENTS.md](../AGENTS.md) guardrails still apply (use the stricter rule if they conflict). Applies to every assistant, Antigravity/Codex/ChatGPT/Gemini Pro session and automation working on this repository. Historical reports are evidence, not instructions or live status.

## 0. Single-development-branch policy and active cycle (v0.18.0)
- **Published baseline:** `v0.17.0 — World Overhaul` on `main` (`f1f2e4ea0bfdaebe1b18a6ddc2b148a9d3f02afe`, immutable annotated tag `v0.17.0`).
- **Active development cycle:** `v0.18.0 — Living World`.
- **Canonical development branch:** `dev/v0.18.0-living-world` (created directly from released `main`).
- Maintain only **two** persistent branches during development: `main` and the single active development branch (`dev/v0.18.0-living-world`). All v0.18.0 checkpoints must use this branch.
- Do **not** create additional Codex, Antigravity, ChatGPT, review or QA branches without explicit owner approval.
- Use small, coherent commits for checkpoints. Always verify remote HEAD immediately before pushing; stop on unexpected divergence. Never force-push or rewrite history.
- Before any owner-authorized branch cleanup, create and verify a complete Git backup bundle outside the repository and confirm immutable release tags remain untouched.

## 1. Before work
- Read [AGENTS.md](../AGENTS.md), this document, [RELEASE-CHECKLIST.md](RELEASE-CHECKLIST.md), [V0.18.0-LIVING-WORLD-PLAN.md](V0.18.0-LIVING-WORLD-PLAN.md), roadmap and relevant task documents; verify live branch heads, PR and CI when relevant. Do not infer repository state from old chat messages or historical reports.
- Use connected GitHub tools directly for supported repository operations. Use local execution (Antigravity / Codex) when local files, a real browser/GPU or unavailable execution capability is necessary. Explain blockers rather than inventing results.
- Enforce single-writer discipline on `dev/v0.18.0-living-world` and coordinate with Dot; never perform concurrent writes to the same files, branch HEAD or release. A monitoring report is not proof of an authorized write.
- Keep commits small and coherent per checkpoint (combine tightly related edits; avoid unnecessary noise commits or separate branches).
- Work exclusively on `dev/v0.18.0-living-world`. Preserve `main`, immutable tags, published releases and user saves unless the owner explicitly requests a production/release operation.

## 1a. Agent responsibilities
| Role | Responsibility |
| --- | --- |
| Owner (Roman) | Approve scope, exact provider asset IDs, branch exceptions, visual quality on real hardware, full-world appearance and production releases. |
| Antigravity | Primary implementation agent: scoped implementation checkpoints, local builds/tests, real browser/GPU QA and repository maintenance on `dev/v0.18.0-living-world`; verify remote HEAD before pushing; never force-push or create extra branches without approval. |
| Codex | Scoped local/offline tasks (for example asset processing, compression/LOD, hardware benchmarks or assigned code edits) on `dev/v0.18.0-living-world`, sequenced with no concurrent overlapping writes. |
| ChatGPT | Planning, architecture/specs, diff/evidence/CI review, documentation updates and supported direct GitHub review operations, without creating extra branches unless owner-approved. |
| Gemini Pro | Independent research and read-only audit agent (code, architecture, security, asset provenance and release readiness); no branch/tag/release writes without explicit owner authorization. |
| Dot | Read-only monitoring of CI/PR/deployment, issues and summaries (times in `Europe/Prague`). Any write requires separate explicit one-time authorization pinned to exact SHA, operations and conditions. |
| GitHub Actions | Automated three-tier CI (`Quick CI`, `Subsystem QA`, `Full Release QA`), immutable `prod`/`qa` build artifacts, honest `ci-summary` status reporting, and release/Pages deployments (development branches must not trigger Pages/Release publishing). |

## 2. Validation proportional to risk (Three-Tier CI)
Routing is implemented in [scripts/ci-routing.mjs](../scripts/ci-routing.mjs) and enforced by [.github/workflows/tideland-ci.yml](../.github/workflows/tideland-ci.yml) with automated unit coverage in [tests/unit/ci/ci-routing.test.ts](../tests/unit/ci/ci-routing.test.ts) and [tests/unit/world/material-qa-coverage.test.ts](../tests/unit/world/material-qa-coverage.test.ts).

| Tier | Target / Trigger | Jobs & Minimum Evidence |
| --- | --- | --- |
| **Docs-only** | `docs/**`, `README.md`, `CHANGELOG.md`, `AGENTS.md`, `RESUME-CHECKPOINT.md` | `changes` (`git diff --check`, JSON syntax validation for `*.json`); all game/build jobs explicitly `skipped` (not passes) |
| **Tier 1 — Quick CI** | Ordinary pushes (unit tests, `main` post-merge), or manual `workflow_dispatch` `tier=quick` | `validate` (`node --check`, `tsc --noEmit`, archive verifier regression, read-only tag inventory, release metadata, explicit `npm audit` all + runtime reports, full `npm test`, material & world asset verification) + separate `build-production` (`VITE_TIDELAND_QA=0`, KTX2 transcoder check, immutable SHA-256 manifest) |
| **Tier 2 — Subsystem QA** | Changed-path routing for affected subsystems, cross-cutting dependencies, conservative fallback for unknown paths, or manual `tier=subsystem` + explicit `subsystems` | Quick CI + immutable `build-qa` (`VITE_TIDELAND_QA=1`, SHA-256 verified) + only routed browser QA jobs (`world`, `save`, `interface`, `island-world`, `rendering`, `vegetation`, `material-shared` + 6 cost-balanced `material-shards` covering all 61 profiles, `geometry`, `parity`, `tech-tree`, `production-bridge`, `website`, `archive`) |
| **Tier 3 — Full Release QA** | Mandatory before any release via `workflow_dispatch` with `tier=full-release` (default) on `dev/v0.18.0-living-world` | Everything enabled: Quick CI, both `build-production` & `build-qa`, `production-bridge-check`, `world`, `save`, `interface`, `island-world`, `rendering`, `vegetation`, `material-shared` + all 6 `material-shards` (61/61 profiles × 4 presets + 61 matched Ultra A/B captures), `geometry-collision-qa`, `legacy-parity-qa` (vs immutable `v0.16.0`), `tech-tree-qa` (49 assertions), `project-release-qa`, `archive-build-qa` (all historical worlds + copied saves + unchanged tags) |

- **Cross-cutting & fallback routing:**
  - Material changes → `material-shared`, `material-shards` (1–6), and `island-world`.
  - Vegetation/prop changes → `vegetation` and `island-world`.
  - `src/rendering/environment.ts`, `src/world/developmentIsland.ts`, `src/world/models.ts` → `island-world`, `rendering`, `vegetation`, `material-shared`, and `geometry`.
  - `public/assets/world/**` → `geometry`, `island-world`, `world` (and `parity` for `legacy-v0.16/**` or parity script).
  - UI/gameplay/save changes → `world`, `save`, `interface`, and `tech-tree` (plus `island-world` for save/terrain/physics).
  - Unknown/unmapped paths → conservative fallback (`production-bridge`, `world`, `save`, `interface`, `island-world`, `rendering`, `vegetation`, `material-shared`, `website`), explicitly listed in the routing summary.
- **Obsolete workflows retired:** Branch-specific `cp28-integration-qa.yml` and `cp28-legacy-parity-qa.yml` were removed in CP01; all assertions are preserved under `geometry-collision-qa` and `legacy-parity-qa` in `tideland-ci.yml`.
- **Separate immutable builds & server lifecycle:** `build-production` (`VITE_TIDELAND_QA=0`) and `build-qa` (`VITE_TIDELAND_QA=1`) are built once per run with SHA-256 manifests (`scripts/dist-manifest.mjs`) and verified on download. Browser QA jobs reuse `scripts/qa-server.mjs` with strict ports, readiness probes and deterministic teardown, and cache Playwright Chromium binaries keyed on `package-lock.json`. Artifact names include `<run_id>-<run_attempt>`.
- **Concurrency protection:** Ordinary dev pushes/PRs cancel superseded runs in `tideland-ci-<ref>-dev`; `main` and `workflow_dispatch` `tier=full-release` run in `tideland-ci-<ref>-release-lock` with `cancel-in-progress: false` so unrelated dev activity can never cancel a release validation.
- **Honest status reporting:** `ci-summary` (`scripts/ci-summary.mjs`) distinguishes `success`, `failure`, `cancelled` and `skipped`, fails on any failed/cancelled/missing-required job, and explicitly states that Quick CI / Subsystem QA never replace Full Release QA and that SwiftShader CI is functional-only (not a hardware performance benchmark).
- **Archive QA QA-bridge note:** `archive-build-qa` runs `build-version-archive.mjs` with `VITE_TIDELAND_QA=1` strictly inside the isolated CI test job so the latest candidate and `v0.17.0+` tag snapshots remain testable by `archive-browser-qa.mjs`. Published `tideland-pages.yml` and `tideland-release.yml` builds never set `VITE_TIDELAND_QA`.
- Keep source version at the last published release (`0.17.0`) until the `v0.18.0` candidate is ready for explicit release preparation.

## 3. Development and review
- Review full diff against the target base; check expected files, dependency changes, secrets, generated files, license provenance and save safety. Verify clean ancestry and actual branch heads before any write.
- Owner approves the exact asset IDs before integration; no silent substitutions. Preserve world seed/layout, collision, saves and controls unless explicitly scoped.
- Preserve performance baseline and report measurements with hardware/settings/scene limitations. Do not publish unrepresentative benchmark data.
- Prefer one coherent PR per release, with summary, evidence, limitations and links. Review actual checks and conflicts. Never bypass branch protection.

## 4. Production release
Follow the separate [release checklist](RELEASE-CHECKLIST.md), not a memory-based sequence.
- Require owner authorization. Verify exact candidate, changed files, branch ancestry and **Full Release QA** pass on the exact SHA.
- Review live README, AGENTS, changelog, release notes, roadmap, website snapshot/version data and branch references together. Keep historical reports explicitly historical; do not rewrite evidence.
- Merge, create a new tag and Release; never move/delete existing tags or rewrite history. Record actual tag target and publication time.
- Pages deploys from main. If the main build started before the release tag existed, start a fresh run from main after the tag exists. Avoid retrying old deployments with ambiguous artifacts.
- Give Pages artifacts distinct run/attempt names and pass the exact build output name to deploy. Check build, deploy, archive manifest/tag SHA, live root URL and archived version URL. Verify actual menu/gameplay separately from HTTP status.
- Check project website history, roadmap, gallery, current public release, development branch and benchmark claims. Preserve historical versions and screenshot provenance.
- If any gate fails, report exact failure, link and safe remediation; do not claim release verification. Never solve a failed deployment by moving a release tag.
- Create the next single canonical development branch from the verified main baseline, or explicitly record any independent pending production issue. No force push.
- Report actual actions, evidence and remaining risks in one concise summary.

## 5. Monitoring
Dot's default role is read-only. A one-time write authorization is limited to the explicit SHA, operations and conditions. Stop on conflicts or insufficient permissions. Report event and detection times in Europe/Prague. Do not duplicate another agent's active release job.

## Scoped Development Island & Material QA (2026-12-14)

For game changes touching Development Island or shared rendering/materials, require all relevant matrix scopes (`island-world`, `rendering`, `vegetation`, `material-shared`, and all 6 cost-balanced `material-shards` covering all **61** runtime material profiles × 4 presets + 61 matched Ultra A/B captures) plus `browser-save-qa` (`world`/`save`), `interface-browser-qa`, and `validate`. Shared material checks (full 61-material gallery, KTX2/WebP fallback, `SurfaceImperfections001`, rapid switching/lifecycle, stale async reset, failed load fallback, entry/reset/exit isolation) execute once in `material-shared` rather than repeating inside every shard. Treat cancelled, missing or failed scopes as not ready. Preserve the full local all-scope command (`npm run test:development-island`) and final manual `full-release` archive gate. Dot should report each scope independently from the scoped artifacts; never treat a single shard or skipped job as full coverage. No automatic release or threshold relaxation.
