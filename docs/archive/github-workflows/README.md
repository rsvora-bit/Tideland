# GitHub Actions workflow inventory and archive

This inventory was checked against local commit `902596a10f459273f4d7436a42f854e3bf257986` and live `origin/dev/v0.19.0-player-experience` at `a21abbb082660e936a3254ed6ede7358fcc88f41` on 2026-12-19. Archived YAML files are copied from the exact source revisions listed below, with trailing whitespace normalized for clean diffs. The listed Git revisions retain the exact historical bytes. Their location under `docs/` keeps them out of GitHub Actions workflow discovery. The original commits and tags remain unchanged.

## Active workflow files

| File | Role and trigger | Dependencies and decision |
|---|---|---|
| [`tideland-ci.yml`](../../../.github/workflows/tideland-ci.yml) | Active CI orchestrator. Runs on pushes to `main` and `dev/**`, pull requests to `main`, and manual dispatch with `quick`, `subsystem`, or `full-release` tier. | Routes checks and calls the build producer twice, project website QA once, and historical archive QA once. Stable aggregate jobs retain public check IDs and names. `ci-summary` evaluates required outcomes. |
| [`tideland-ci-build.yml`](../../../.github/workflows/tideland-ci-build.yml) | Reusable immutable production/QA build producer. `workflow_call` only. | Called by the orchestrator for `prod` and `qa`. Publishes the exact `artifact_attempt` output used by consumers to select immutable artifacts by mode, SHA, run ID and producer attempt. |
| [`tideland-ci-website-qa.yml`](../../../.github/workflows/tideland-ci-website-qa.yml) | Reusable project website QA. `workflow_call` only. | Called by the orchestrator's website QA implementation job. Its aggregate preserves the established public check. |
| [`tideland-ci-archive-qa.yml`](../../../.github/workflows/tideland-ci-archive-qa.yml) | Reusable historical archive compatibility QA. `workflow_call` only. | Called by the orchestrator after the QA build. It assembles and verifies the historical archive, exercises copied legacy saves, and checks historical refs. Its aggregate preserves the established public check. |
| [`tideland-pages.yml`](../../../.github/workflows/tideland-pages.yml) | Active Pages publisher. Runs on `main` pushes, semantic version tag pushes, and manual dispatch. | One workflow with `build` followed by `deploy`. It is independent of development CI and uses a non-cancelling Pages concurrency lock. |
| [`tideland-release.yml`](../../../.github/workflows/tideland-release.yml) | Active tagged release publisher. Runs on `v*.*.*` tag pushes. | Creates release notes and a GitHub Release when one is missing. It does not call another workflow. Pages separately processes the same version tag to build the archived site. |

The three `workflow_call` definitions stay as separate files because that is the supported GitHub reusable-workflow invocation model. They contain cohesive build, website QA and archive QA jobs. Their separation introduces no independent push or dispatch trigger. The orchestrator owns routing, stable checks, artifact identity and summary status.

## Archived historical workflow files

The files below were no longer present in the active `.github/workflows` directory. They are preserved here for review and historical context. No active QA control was removed as part of this inventory. The CP28 assertions were carried into current geometry/collision and legacy-parity QA by the CP01 CI overhaul.

| Archived file | Historical purpose | Source revision | Retirement evidence |
|---|---|---|---|
| `cp28-integration-qa.yml` | One-off CP28 integration QA | `eef2255a4a56f4c9661e177d0bccedafa398b830^` | Removed by CP01 commit `eef2255a4a56f4c9661e177d0bccedafa398b830`; relevant assertions retained in current CI. |
| `cp28-legacy-parity-qa.yml` | One-off CP28 legacy parity QA | `eef2255a4a56f4c9661e177d0bccedafa398b830^` | Removed by CP01 commit `eef2255a4a56f4c9661e177d0bccedafa398b830`; parity coverage retained in current CI. |
| `import-tideland.yml` | Initial one-time project import workflow | `9d6bf3ed6e7dcf72dc639ce016b26d9bc7287ccb^` | Removed by repository replacement commit `9d6bf3ed6e7dcf72dc639ce016b26d9bc7287ccb`. |
| `publish-foundation-v015.yml` | Isolated v0.15.0 Foundation publication | `0f8127a7d1b0880895f758b651869ede745bef86` | Retained only as a historical release-branch snapshot; current release and Pages workflows supersede it. |
| `tideland-hud-v024.yml` | One-off v0.2.4 HUD validation | `97a6e32d3530120673dcd32bfda48cb3feb89fee^` | Removed in commit `97a6e32d3530120673dcd32bfda48cb3feb89fee`. |
| `tideland-menu-saves-v070.yml` | One-off v0.7.0 menu/save validation | `a494da4f6cbeb1c87a4c41f050894122b0182a29^` | Removed in commit `a494da4f6cbeb1c87a4c41f050894122b0182a29`. |
| `tideland-menu-v030.yml` | One-off v0.3.0 menu/settings validation | `44d5a9c636e4fa5fc38c6109a4ef8e0b1a99198c^` | Removed in commit `44d5a9c636e4fa5fc38c6109a4ef8e0b1a99198c`. |
| `tideland-preview.yml` | Isolated Foundation preview assembly | `4919696911b15a1c7a4288bcf090de63353b2140` | Historical preview-branch snapshot, absent from the active workflow tree. |
| `tideland-v023-reconcile.yml` | One-off v0.2.3 reconciliation validation | `75ff61333a4827675d2a9bb16a723f5a5d9055f5^` | Removed in commit `75ff61333a4827675d2a9bb16a723f5a5d9055f5`. |
| `tideland-v071-fixes.yml` | One-off v0.7.1 fixes validation | `a5a6cebe5a3bb5a357c3c7f4f50eafc3b11a0e3e^` | Removed in commit `a5a6cebe5a3bb5a357c3c7f4f50eafc3b11a0e3e`. |
| `tideland-v072-fixes.yml` | One-off v0.7.2 fixes validation | `2677d541289905a3f12416b807e08fb44f2bc6e5^` | Removed in commit `2677d541289905a3f12416b807e08fb44f2bc6e5`. |
| `v073-browser-smoke.yml` | Temporary v0.7.3 browser smoke workflow | `fb65dc646237cf77e6b7bdef8d432de38a10085c^` | Explicitly removed by commit `fb65dc646237cf77e6b7bdef8d432de38a10085c`. |
| `v073-patch.yml` | One-off v0.7.3 patch validation | `fb864478172c62d251420896be3ce12240ae3f48^` | Removed in commit `fb864478172c62d251420896be3ce12240ae3f48`. |
| `v074-patch.yml` | One-off v0.7.4 patch validation | `18702491b5c0110a1039d4a1144291a4f8ce29e5^` | Removed in commit `18702491b5c0110a1039d4a1144291a4f8ce29e5`. |
| `v075-patch.yml` | One-off v0.7.5 patch validation | `4feb51b842fb0c9e092b3f27b37203f6e4b20bb2^` | Removed in commit `4feb51b842fb0c9e092b3f27b37203f6e4b20bb2`. |
| `v076-patch.yml` | One-off v0.7.6 patch validation | `d6f4c8a47c69f676fef8c8d9db9b943a1f9fcdd5^` | Removed in commit `d6f4c8a47c69f676fef8c8d9db9b943a1f9fcdd5`. |

The historical copies are not CI entry points and must not be copied back under `.github/workflows`. Their source revisions remain available in Git history.

\n
