# CI and test infrastructure

This document describes the CI layout on `dev/v0.19.0-player-experience`. It gives safe commands for local checks, GitHub Actions reruns and older checkpoint review. Treat the live workflows and routing tests as the source of truth when this snapshot becomes stale.

See [the workflow inventory and retired workflow archive](archive/github-workflows/README.md) for the current six workflow files, their triggers and callers, and snapshots of historical one-off workflows kept outside GitHub Actions discovery.

## Current layout

| Area | Source of truth | Responsibility |
|---|---|---|
| Workflow entry, tier dependencies, job conditions, concurrency, artifact use and status aggregation | `.github/workflows/tideland-ci.yml` | One orchestrating workflow for Quick CI, Subsystem QA and Full Release QA |
| Immutable build producers | `.github/workflows/tideland-ci-build.yml` | Reusable production or QA build, manifest, attempt output and artifact upload |
| Project website QA | `.github/workflows/tideland-ci-website-qa.yml` | Reusable release metadata, site assembly, desktop/mobile browser checks and screenshot artifact |
| Historical archive QA | `.github/workflows/tideland-ci-archive-qa.yml` | Reusable archive build, all-version verification, copied-save browser QA and historical-ref integrity checks |
| Changed-path classification and manual subsystem selection | `scripts/ci-routing.mjs` | Maps changed paths or dispatch inputs to required build and QA jobs |
| Routing, artifact retry and material coverage contracts | `tests/unit/ci/ci-routing.test.ts`, `tests/unit/ci/ci-artifact-retry.test.ts`, `tests/unit/world/material-qa-coverage.test.ts` | Protects workflow decisions and cross-job invariants |
| Build manifests | `scripts/dist-manifest.mjs` | Writes and verifies SHA-256 manifests for production and QA bundles |
| Shared immutable artifact consumer | `.github/actions/download-verified-build/action.yml` | Composes the immutable artifact name from mode, commit SHA, run ID and producer attempt, then verifies its manifest |
| Shared Chromium setup | `.github/actions/setup-playwright-chromium/action.yml` | Restores the existing OS and lockfile keyed cache and installs Chromium plus Linux system dependencies using the same cache-hit branch |
| Browser server lifecycle | `scripts/qa-server.mjs` | Strict local port use, readiness probes, static or Vite serving, process cleanup |
| Honest final status | `scripts/ci-summary.mjs` | Fails the run for required failures, cancellations or missing jobs, while preserving `skipped` as a separate outcome |
| Unit tests | `tests/unit/<area>/*.test.ts`, plus focused tests under `src/` and `scripts/` | Vitest tests grouped by subsystem while retaining source-adjacent tests and script contract tests |
| Browser and subsystem QA | `scripts/qa/<area>/*.mjs`, exposed through `package.json` | Headless functional QA grouped by archive, gameplay, geometry, player, rendering, tech tree, UI, website and world |
| Release and archive workflows | `.github/workflows/tideland-release.yml`, `.github/workflows/tideland-pages.yml` | Release and Pages publication. These are separate from development CI. |

`tideland-ci.yml` is the orchestrator with 26 jobs, including 22 stable check jobs and four reusable-workflow implementation calls. Build production, project website QA and historical archive QA delegate their self-contained work to reusable workflows. Thin aggregate jobs preserve the original public check IDs and displayed names, and report a failure if an implementation workflow fails or is skipped unexpectedly. Artifact download/manifest verification and the repeated Playwright Chromium cache/install sequences are centralized in local composite actions. Node setup and dependency installation remain in each build or browser job, preserving independent job setup. Unit tests are grouped below `tests/unit/` by subsystem. Browser QA entrypoints are grouped below `scripts/qa/` by the primary subsystem they exercise. Package script names and workflow job names remain stable, and CI contract tests validate the moved entrypoint paths, aggregate checks and reusable workflow contracts.

## CI tiers and routing

- **Quick CI** runs the routing check and, for code/config changes, syntax checks, TypeScript, release metadata validation, dependency audit, unit tests and selected asset checks. Ordinary pushes to `dev/**` also produce the production build. Pure documentation-only changes retain the docs-only route.
- **Subsystem QA** runs Quick CI, creates immutable production and QA bundles as needed, then runs the routed browser jobs. A material change also runs the shared material check and the six material shards. Unknown paths use the conservative fallback in `scripts/ci-routing.mjs`.
- **Full Release QA** is manually dispatched with `tier=full-release`. It enables all release gates. It is required for release readiness and is not implied by a successful Quick CI or Subsystem run.
- `workflow_dispatch` accepts `tier` values `quick`, `subsystem` and `full-release`. The optional `subsystems` input accepts comma-separated identifiers from the workflow description. Keep those identifiers aligned with `VALID_SUBSYSTEMS` in `scripts/ci-routing.mjs`.

Ordinary pushes to `dev/**` run Quick CI and the production build by default. Long browser suites, material shards, Tech Tree and other subsystem jobs are not automatically routed unless the repository Actions variable `TIDELAND_AUTO_DEEP_QA` is set to the string `true` (case-insensitive true/1/yes/on are accepted). This is one switch to restore the previous changed-path automation. Manual `workflow_dispatch` with `tier=subsystem` or `tier=full-release` is unaffected by this variable. Pull-request and `main` routing are also unchanged. Full Release QA remains required before every release.

Skipped subsystem jobs are explicitly reported as `skipped` and are never counted as executed passes. `CI Summary` fails when a required job fails, is cancelled, or is missing. Ordinary development pushes use a branch-scoped concurrency group that cancels superseded runs. This avoids spending CI on stale commits. The protected full-release dispatch group has cancellation disabled.

## Immutable build artifacts and reruns

The production producer is `build-production`, and the QA producer is `build-qa`. Each producer writes a SHA-256 manifest, records `GITHUB_RUN_ATTEMPT` as the `artifact_attempt` job output, then uploads an immutable artifact whose name includes the commit, run ID and producing attempt. All 16 artifact consumers use `.github/actions/download-verified-build/action.yml`. The caller passes the build mode, full commit SHA, workflow run ID, producer attempt and manifest file. Consumers must select the producing job's output:

```yaml
mode: qa
commit_sha: ${{ github.sha }}
run_id: ${{ github.run_id }}
producer_attempt: ${{ needs['build-qa'].outputs['artifact_attempt'] }}
```

The production equivalent uses `needs['build-production'].outputs['artifact_attempt']`. The composite action constructs the exact artifact name from these four explicit inputs. Do not substitute the consumer's `github.run_attempt`. When only failed jobs are rerun, the existing build artifact retains the producer attempt in its name. Re-run consumers must continue to refer to that producer identity. The regression test checks every action caller, its producer output reference, and the action's artifact-name construction.

The ordinary Subsystem run #373 on `f00dc917cac518dcb2f937dfa876cfec2e20a79b` uploaded attempt-1 production and QA artifacts. Its completed consumers downloaded and verified those artifacts successfully. Tech Tree and material-shard jobs were later cancelled by a newer push. That run did not exercise a partial rerun of a completed consumer, so attempt-2 recovery still needs an explicit GitHub Actions validation. The local contract tests verify every workflow caller and the composite action's manifest inputs. Perform a hosted rerun validation on a completed Subsystem run when no newer push is active. Rerunning a consumer in the same dev concurrency group while a newer run is active may interfere with that newer run. Do not count a queued, skipped or cancelled job as a pass.

GitHub build artifacts are temporary and expire. Download or preserve evidence needed for a checkpoint before the retention period ends. The exact expiration is shown in the artifact details.

## Local test commands

Run commands from the repository root with the checked-in lockfile. Node.js 22 is the CI runtime.

| Purpose | Command |
|---|---|
| Install exact dependencies | `npm ci` |
| Full unit suite | `npm test` |
| One Vitest file | `npm test -- tests/unit/ci/ci-routing.test.ts` |
| CI routing and retry contracts | `npm test -- tests/unit/ci/ci-routing.test.ts tests/unit/ci/ci-artifact-retry.test.ts` |
| Material QA coverage contract | `npm test -- tests/unit/world/material-qa-coverage.test.ts` |
| TypeScript check | `npx tsc --noEmit` |
| Production build | `npm run build` with `VITE_TIDELAND_QA=0` |
| QA build | `npm run build` with `VITE_TIDELAND_QA=1` |
| CI routing script syntax | `node --check scripts/ci-routing.mjs` |
| All browser QA entrypoint syntax | `Get-ChildItem scripts/qa -Recurse -Filter *.mjs | ForEach-Object { node --check $_.FullName }` in PowerShell |
| QA server script syntax | `node --check scripts/qa-server.mjs` |
| CI summary script syntax | `node --check scripts/ci-summary.mjs` |
| Dist manifest script syntax | `node --check scripts/dist-manifest.mjs` |
| Check working diff whitespace | `git diff --check` |

On PowerShell, set the build mode for the command session with `$env:VITE_TIDELAND_QA='0'` or `$env:VITE_TIDELAND_QA='1'`. The build removes and rewrites `dist/`. Do not use a production build command in a worktree while a local browser preview depends on that same `dist/` folder.

Browser QA is run through its named package scripts. The script names are stable, and their entrypoints live in `scripts/qa/<area>/`. Common commands include `npm run test:browser`, `npm run test:menu-settings`, `npm run test:interface20`, `npm run test:world`, `npm run test:testing-mode`, `npm run test:tech-tree`, `npm run test:development-island`, `npm run test:development-geometry`, `npm run test:development-vegetation` and `npm run test:development-impostor-distance`. Check `package.json` for the current full command. Use `scripts/qa-server.mjs` for custom browser probes so the server has a readiness check and deterministic teardown.

Most browser QA scripts consume a built site rather than Vitest. A passing unit suite does not replace a routed browser QA job. Some commands require selected external asset files or a current browser installation. Report missing prerequisites as unavailable rather than marking the check passed.

The `npm test` Vitest command excludes `scripts/verify-version-archive.test.mjs`. Quick CI runs that archive verifier as its own named step, so the exclusion does not mean the repository skips the check.

## Rerun a GitHub Actions check

1. Open **Actions → Tideland CI** and select the run for the exact commit SHA.
2. Inspect the `changes` routing result and the individual job outcomes. Record `success`, `failure`, `cancelled` and `skipped` separately.
3. Use **Re-run failed jobs** when only failed or cancelled jobs need another attempt and their successful build producers still exist. Avoid **Re-run all jobs** unless a fresh producer build is intended.
4. Confirm the producer's artifact attempt and name, then confirm the consumer's download and manifest verification steps. If a later dev push started a newer run, wait for that run before retrying jobs in the shared dev concurrency group.
5. Link the run and record the exact commit in the checkpoint worklog. A newer commit's passing run is not evidence that an older SHA's run passed.

For focused manual subsystem QA, use the workflow dispatch form with `tier=subsystem` and exact comma-separated `subsystems`. For release validation, use `tier=full-release` on the canonical development branch and retain the protected concurrency lock. Do not invoke full-release simply to make a development run look green.

## Review an older checkpoint safely

Use a separate detached worktree instead of moving the active development branch. First preserve any uncommitted changes in the active checkout. Then fetch the remote refs and create a new worktree at the exact old commit or immutable tag:

```sh
git status --short --branch
git fetch origin --tags
git worktree add --detach ../tideland-checkpoint-review <commit-sha-or-tag>
git -C ../tideland-checkpoint-review rev-parse HEAD
git -C ../tideland-checkpoint-review status --short --branch
```

Run the relevant tests inside that worktree. Do not use `git reset --hard` or `git clean` to move an active checkout to an older checkpoint. Keep the worktree until its evidence is captured. Remove it only when its worktree status is clean and its path is confirmed. A commit checkout is a read-only history reference unless changes are deliberately made in that detached worktree.

## Organization recommendation

Keep the current tier classifier and `ci-summary` at the workflow entry point. They are the cross-cutting contract for branch filters, dispatch inputs, concurrency and honest status. Avoid creating a separate workflow per subsystem. That would multiply triggers, concurrency rules and summary logic.

Refactor in small stages:

1. Immutable artifact download and manifest verification are implemented as a local composite action. Keep producer attempt outputs in the caller workflow and pass the exact SHA and run ID into the action. Verify partial rerun behavior in hosted Actions before changing its contract.
2. The common Playwright Chromium cache and installation extraction is implemented in `.github/actions/setup-playwright-chromium/action.yml`. It keeps the existing cache key/path and the `install-deps` versus `install --with-deps` behavior. Browser environment setup remains local to each job. Keep subsystem-specific script names, environment variables, timeouts, outputs and artifact uploads visible in the calling workflow.
3. Production and QA builds call `.github/workflows/tideland-ci-build.yml`. Project website and historical archive QA call their subsystem workflows. Stable aggregate jobs retain the original public check IDs, displayed names and status keys. Keep caller conditions, producer outputs and immutable artifact identity unchanged. Hosted CI must verify output forwarding and rerun behavior after workflow extraction.
4. Preserve current jobs and names as long as possible because they are check names used by branch protection and CI summaries. Update branch protection only with explicit owner approval.
5. Keep short or tightly coupled browser QA jobs in the orchestrator when extraction would obscure dependencies or risk stable check names. Consider a reusable workflow for material shards only after validating matrix output propagation, artifact retention, caller `needs` context and permissions on a test run.
6. Unit tests have been grouped in `tests/unit/<area>/`. Vitest discovery includes `tests/unit/**/*.test.ts`, source-adjacent `src/**/*.test.ts` and script tests under `scripts/**/*.test.mjs`. CI routing and material coverage references use the grouped paths. Compare the discovered file inventory when adding or moving tests.
7. Browser QA entrypoints have been grouped under `scripts/qa/<area>/`. Package script names, CI job names, conditions, timeouts, outputs, artifact uploads and routing selection remain unchanged. The CI path contract test verifies that referenced entrypoints exist. Compare selected browser controls before and after future moves.

The current refactor replaces the repeated Playwright Chromium cache/install steps and keeps each QA command, environment, timeout, output upload, job dependency, check name, routing, concurrency and Full Release QA scope in the caller workflow.
