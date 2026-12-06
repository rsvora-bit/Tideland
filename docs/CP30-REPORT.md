# CP30 — Release documentation & pull request preparation

**Date:** 2026-12-06
**Candidate:** `238a3fd805c5b4589a8c6efb0a7a985016e33d41`
**Head branch:** `dev/v0.16.0-interface`
**Target branch:** `main`
**Current public release:** v0.15.0 / EA-15.0
**Candidate status:** unpublished v0.16.0 / EA-16.0, **READY WITH WARNINGS**

## Candidate and CI verification

The local branch and `origin/dev/v0.16.0-interface` both point at the candidate SHA. `origin/main` is an ancestor of the candidate. The CP30 working tree contains only local documentation and evidence changes; no commit, push, merge, tag, release, or Pages deployment was performed.

GitHub Actions [CI #186](https://github.com/rsvora-bit/Tideland/actions/runs/47673361234) was independently checked. It ran on this exact SHA and completed successfully with all five jobs passed: `validate`, `archive-build-qa`, `browser-save-qa (save)`, `interface-browser-qa`, and `browser-save-qa (world)`. No CI was rerun.

## Release documentation updated

- Replaced current-candidate CI #185 wording with exact-SHA CI #186 results in `CHANGELOG.md` and `docs/releases/v0.16.0.md`; historical references to CI #185 remain as accurate checkpoint history and are explicitly superseded by CP29.
- Reflowed the v0.16.0 release-note draft into readable Markdown and clarified that v0.15.0 remains the current public version.
- Added `docs/CP29-REPORT.md` with the 49/49 NVIDIA renderer result, the A/B methodology and data, order effect, p95/1% low, and limits of RAF timing and the static menu scene.
- Added raw interval and Tech Tree JSON, renderer context, and four actual CP29 game screenshots below `docs/evidence/cp29/` and `docs/screenshots/cp29/`.
- Updated `docs/RELEASE-AND-RENAME.md`, `docs/ROADMAP-WEB.md`, the current-disposition sections of CP25–CP28 reports, and `website/data/development.json`. Its checkpoint is now CP30 while its current public version remains v0.15.0. Earlier conclusions are retained as historical snapshots.
- No CP30 change modifies game source, player saves, public benchmark data, or release metadata.

## Diff and scope audit

The complete candidate-to-main diff was reviewed by path and category: `origin/main` at `b71f9836f28b34af47ff12284430cd02542dbb51` to the exact candidate has 117 pre-existing tracked paths; CP30 adds nine documentation/evidence paths, for 126 unique paths in the review scope. The diff includes the Interface 2.0 and benchmark implementation, automated QA, static website and historic screenshots, release metadata/documentation, and the CP29 QA evidence described above. The only package manifest version change is the intended v0.16.0 candidate metadata. The lockfile’s package changes relative to main are development-tool updates; no game runtime dependency was changed in CP30.

`git diff --check` passes; new Markdown links and copied raw JSON were also checked. CP30 itself changes no source or configuration paths. The reviewed diff contains no original save export, `.env`, private key, credential/token, local browser profile, cache, `node_modules`, `dist`, generated archive bundle, or other local machine configuration. Historical tags and Releases are unchanged. v0.16.0 remains a candidate; no public benchmark data were added.

## Release assessment

**READY WITH WARNINGS for PR review, not public release.** CI #186 and the targeted Tech Tree QA pass. CP29 did not reproduce the prior −8.48% as a stable version-specific difference, but the strong order effect and lack of an active-gameplay/GPU-timestamp measurement leave performance sign-off qualified. Keep benchmark results private/internal.

A pull request may be prepared from `dev/v0.16.0-interface` into `main`. Review and approval of that PR must remain separate from any merge, tag, GitHub Release, or Pages deployment. Do not interpret this report as authorization for those publication steps.

## Pull request draft

**Title:** Tideland v0.16.0 — Interface & Benchmark 2.0

**Base:** `main`
**Compare:** `dev/v0.16.0-interface`

### Description

Prepare Tideland v0.16.0 / EA-16.0 with the Interface 2.0 redesign, deterministic Quick/Cinematic benchmark workflows, release notes, and source-backed QA documentation.

- Refresh the main menu, Settings, map, Tech Tree, stations, HUD, inventory, crafting and save browser while preserving existing save formats, controls and localized behavior.
- Add Quick and six-scene Cinematic benchmarks with bounded JSON history/import, cancellation/state restoration safeguards, and interval-based metrics.
- Preserve the v0.15.0 public release and all historical tags/releases. This PR does not create v0.16.0 publication metadata on GitHub, a tag, or a Pages deployment.
- Record CI #186 success on exact candidate `238a3fd805c5b4589a8c6efb0a7a985016e33d41` (5/5 jobs); targeted CP29 Tech Tree QA passed 49/49 on ANGLE/NVIDIA RTX 5060/D3D11.
- Include CP29 raw timing data and screenshots. The repeated static-menu A/B averaged 242.12 FPS (v0.15.0) vs 242.41 FPS (candidate, +0.12%); mean p95 callback interval was 19.28 ms for both. Order effect was substantial, so these results do not prove a performance gain or rule out gameplay regression. No unstable benchmark values were added to public website data.

**Review note:** v0.16.0 remains an unpublished candidate. Treat performance as **READY WITH WARNINGS** pending any separately required active-gameplay/GPU-timestamp sign-off. Merge and release/publish actions require separate owner approval.
