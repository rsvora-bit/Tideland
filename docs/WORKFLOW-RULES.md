# Tideland workflow rules

Active policy updated for **v0.18.0 — Living World** (CP00, 2026-12-14). Baseline established on 2026-12-07; existing [AGENTS.md](../AGENTS.md) guardrails still apply (use the stricter rule if they conflict). Applies to every assistant, Antigravity/Codex/ChatGPT session and automation working on this repository. Historical reports are evidence, not instructions or live status.

## 0. Single-development-branch policy and active cycle (v0.18.0)
- **Published baseline:** `v0.17.0 — World Overhaul` on `main` (`f1f2e4ea0bfdaebe1b18a6ddc2b148a9d3f02afe`, immutable annotated tag `v0.17.0`).
- **Active development cycle:** `v0.18.0 — Living World`.
- **Canonical development branch:** `dev/v0.18.0-living-world` (created directly from released `main`).
- Maintain only **two** persistent branches during development: `main` and the single active development branch (`dev/v0.18.0-living-world`). All v0.18.0 checkpoints must use this branch.
- Do **not** create additional Codex, Antigravity, ChatGPT, review or QA branches without explicit owner approval.
- Use small, coherent commits for checkpoints. Always verify remote HEAD immediately before pushing; stop on unexpected divergence. Never force-push or rewrite history.
- Before any owner-authorized branch cleanup, create and verify a complete Git backup bundle outside the repository and confirm immutable release tags remain untouched.

## 1. Before work
- Read [AGENTS.md](../AGENTS.md), this document, [RELEASE-CHECKLIST.md](RELEASE-CHECKLIST.md), roadmap and relevant task documents; verify live branch heads, PR and CI when relevant. Do not infer repository state from old chat messages or historical reports.
- Use connected GitHub tools directly for supported repository operations. Use local execution (Antigravity / Codex) when local files, a real browser/GPU or unavailable execution capability is necessary. Explain blockers rather than inventing results.
- Enforce single-writer discipline on `dev/v0.18.0-living-world` and coordinate with Dot; never perform concurrent writes to the same files, branch HEAD or release. A monitoring report is not proof of an authorized write.
- Keep commits small and coherent per checkpoint (combine tightly related edits; avoid unnecessary noise commits or separate branches).
- Work exclusively on `dev/v0.18.0-living-world`. Preserve `main`, immutable tags, published releases and user saves unless the owner explicitly requests a production/release operation.

## 1a. Agent responsibilities
| Role | Responsibility |
| --- | --- |
| Owner (Roman) | Approve scope, exact provider asset IDs, branch exceptions, visual quality on real hardware, full-world appearance and production releases. |
| Antigravity | Scoped implementation checkpoints, local builds/tests, real browser/GPU QA and repository maintenance on `dev/v0.18.0-living-world`; verify remote HEAD before pushing; never force-push or create extra branches without approval. |
| Codex | Scoped local/offline tasks (for example asset processing, compression/LOD, hardware benchmarks or assigned code edits) on `dev/v0.18.0-living-world`, sequenced with no concurrent overlapping writes. |
| ChatGPT | Planning, architecture/specs, diff/evidence/CI review, documentation updates and supported direct GitHub review operations, without creating extra branches unless owner-approved. |
| Dot | Read-only monitoring of CI/PR/deployment, issues and summaries (times in `Europe/Prague`). Any write requires separate explicit one-time authorization pinned to exact SHA, operations and conditions. |
| GitHub Actions | Automated unit/build/browser/archive QA checks and release/Pages deployments (development branches must not trigger Pages/Release publishing). |

## 2. Validation proportional to risk
| Change | Minimum evidence |
| --- | --- |
| Documentation, evidence | Inspect exact diff, links, JSON and version claims; no full game QA |
| Project website | Static assembly, data schema and links; targeted desktop/mobile website QA |
| CI or deployment | Workflow syntax, event/path routing, failure behavior, artifact naming and relevant workflow execution |
| Gameplay / UI | Unit tests, build, targeted subsystem/browser tests |
| Graphics / world / saves | Unit/build, relevant browser/world/save QA, preservation of world identity, matched visual/performance evidence when making performance claims |
| Release | Full required unit/build, browser world/save/interface, historical archive QA, dependency review, website checks and explicit performance caveats |

- Ensure the actual release branch is eligible for the archive job. The inherited v0.17 workflow permits explicit `workflow_dispatch` on any dev branch for the full historical gate; ordinary pushes intentionally skip it. Verify the manual run and both docs-only and runtime classifications before release. Changes to CI cannot be treated as proof of the CI itself.
- Record SHA and scope. A skipped job is not a pass. Reuse earlier evidence only when the intervening diff proves the relevant code is unchanged and the required policy allows it.
- Unknown or ambiguous changes default to the more conservative relevant checks. Do not suppress failures or weaken tests to get green.
- Keep source version at the last published release (`0.17.0`) until the `v0.18.0` candidate is ready for explicit release preparation.

## 3. Development and review
- Review full diff against the target base; check expected files, dependency changes, secrets, generated files, license provenance and save safety. Verify clean ancestry and actual branch heads before any write.
- Owner approves the exact asset IDs before integration; no silent substitutions. Preserve world seed/layout, collision, saves and controls unless explicitly scoped.
- Preserve performance baseline and report measurements with hardware/settings/scene limitations. Do not publish unrepresentative benchmark data.
- Prefer one coherent PR per release, with summary, evidence, limitations and links. Review actual checks and conflicts. Never bypass branch protection.

## 4. Production release
Follow the separate [release checklist](RELEASE-CHECKLIST.md), not a memory-based sequence.
- Require owner authorization. Verify exact candidate, changed files, branch ancestry and relevant checks.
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

## Scoped Development Island QA (2026-12-08)

For game changes, require all development-island-qa matrix scopes (world, material, rendering) plus existing browser-save-qa world/save, interface and validate. Treat cancelled, missing or failed scopes as not ready. Preserve the full local all-scope command and final manual archive gate. Dot should report these independently and use the scoped artifacts; do not treat a successful old World subjob alone as full Development Island coverage. No automatic release or threshold relaxation.
