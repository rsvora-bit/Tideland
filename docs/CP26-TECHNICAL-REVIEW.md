# CP26 — Technical Review of CP25

**Review date:** 2026-12-06
**Candidate:** `f8c33733fa02ed6dd4cb9eecaabc0b447b2995cb`
**Baseline:** `5b6de90707c85cd0309538f16ebcb3dd2e807a03`
**Recommendation at CP26 review time:** **NOT READY** for v0.16.0 release sign-off. This historical decision is superseded by the CP28 disposition below.

This review is read-only except for this report. No tests, browser QA, benchmarks, builds, dependency audits, or game sessions were launched for the review. No source files, commits, remotes, release metadata, tags, Pages deployments, or player saves were changed.

## Repository state and commit history

The isolated checkout was on local branch `cp25/windows-qa-2026-12-06`, with `HEAD` exactly at the requested candidate SHA and a clean working tree before this report was added. This is a candidate QA branch name, not `dev/v0.16.0-interface`. No staged changes were present.

Five commits sit between the requested baseline and candidate (38 paths changed; 978 insertions and 132 deletions):

1. `4d48056c80cf90e97b4cc80bd5898ccee9fc6f59` — add cinematic benchmark routes and overlay.
2. `e05b91e8263bd0ab701ae25178354b828d0a9885` — validate metrics and local result history.
3. `bec5f3c2c0d3aaf92e58f31af4a57b43bfe61929` — add website performance charts and future-version site support.
4. `3cd7343809383399ea0931d5f84b18b7c2aa7bb3` — add CP25 report, roadmap updates, release draft, and QA artifacts.
5. `f8c33733fa02ed6dd4cb9eecaabc0b447b2995cb` — format the CP25 report.

The source diff covers `src/app/GameApp.ts`, the benchmark modules, weather snapshots, benchmark tests and scripts, benchmark UI/CSS, and website generation/rendering. The five-commit history is intact in this isolated clone. No remote or GitHub CI state was changed or checked as part of this review.

## Source review

### Benchmark protocol, camera, environment, and metrics

- Quick and Cinematic are separate protocol IDs and versions. Scene IDs and seed `731942` are stable; Cinematic records route version `2.0.1`.
- Camera routes are generated from the seeded world’s existing terrain, trees, POIs, stations, and structures. The route builder samples terrain and obstacle clearances before constructing the smoothed Catmull–Rom path. QA captures report positive clearance on all six scenes. The game checks the active preview seed and refuses to start the benchmark in a player world.
- Scene time and weather are fixed; the prior simulation time, weather state, weather visuals, camera pose/FOV/up vector, and capture pause state are restored on completion or cancellation. Resize, blur, hidden-tab, WebGL-loss, and ESC paths cancel an active run.
- Raw `requestAnimationFrame` intervals feed FPS, 1% low, P95, average frametime, scene metrics, and render-call/triangle summaries. The severe-gap guard invalidates pauses over 1,000 ms; lesser stalls remain in the measured distribution. P95 uses nearest-rank over the sorted frame intervals. This is browser frame timing, not GPU timer-query timing.
- Renderer classification is conservative: software strings are labeled software; other renderer strings remain `hardware-unverified`. That avoids treating a reported renderer string as proof of hardware.
- Local history is capped at 20 records. Import validates protocol, scene set/order, dimensions, metrics, and optional screenshots; it strips screenshots before storage. Compatibility checks include protocol, scene IDs, dimensions, settings, renderer, browser, and hardware signature. QA-only records are not stored by the runtime path and are excluded from comparisons.
- The benchmark QA script explicitly uses SwiftShader and marks its output QA-only. Its screenshots are functional route imagery, not performance evidence.

### Results import/export and save isolation

The benchmark history uses the distinct key `tideland:benchmark-history:v1`; it does not import benchmark JSON as game saves. The benchmark starts only from the fixed-seed menu preview with no active player world. The committed browser QA checks that benchmark/cancel/export activity leaves local storage unchanged apart from its test sentinel and rejects a QA-only export. This supports benchmark-state isolation; it is not itself a migration test for real player saves.

### Site, release history, archive behavior, and UI

- The version generator derives entries from changelog headings, local semantic tags, the saved GitHub Release snapshot, and the historical screenshot index. The isolated future-version QA simulates a sixteenth version and checks its SHA, latest-tag/latest-published distinction, and preservation of the game root and historical archive paths.
- Public benchmark data remains an empty state; synthetic data is visibly labeled as a QA fixture. No Windows or Mac measurements were added to public benchmark data.
- The benchmark chooser/results UI and its styles are localized and leave the existing game settings/save keys unchanged. I found no confirmed gameplay UI regression in this diff. One accessibility gap is listed below.
- `AGENTS.md` says generated screenshots and QA artifacts should not be committed. The documentation commit nevertheless adds generated PNGs and a QA manifest under `docs/screenshots/`; this should be reconciled with repository policy.

## Existing validation evidence

No checks in this table were rerun. “Documented” means the result is recorded in the CP25 files; external Windows artifacts are stored beside the isolated checkout and are not tracked by Git.

| Check | Evidence found | Review status |
|---|---|---|
| 623 unit tests | `docs/CHECKPOINT-25-REPORT.md` records `npm test` PASS, 623/623 across 65 files. | Documented pass; not rerun. |
| Tech Tree 49/49 | External `../../outputs/tech-tree/results.json` records 49 assertions and zero errors. The file does not embed the candidate SHA. The committed CP25 report still says the final replay timed out and only CP24 had passed 49/49. | Windows result exists; candidate provenance is indirect and the committed status is stale. |
| Interface QA 31/31 | `docs/CHECKPOINT-25-REPORT.md` records 31/31 at 1280×720 and 1920×1080 with no console errors. | Documented pass; not rerun. |
| Three real player saves | External `../../outputs/player-saves/migration-results.json` names candidate `f8c3373…`; v0.12.0, v0.11.0, and v0.9.1 load/save/reload without inventory or structure changes. The manifest records the source-copy SHA; the Windows session record reports the original hash unchanged before and after. | Pass in the isolated Windows QA profile; originals were not changed. The committed CP25 report predates this and says no owner saves were available. |
| Production build | CP25 report records `npm run build` PASS. The Windows handoff records a successful production build of the candidate. A large-chunk advisory (~3.60 MB / ~1.23 MB gzip) remains. | Pass documented; not rebuilt. |
| `npm audit` | CP25 report records `npm audit` and `npm audit --omit=dev` with zero vulnerabilities. | Documented pass; not rerun. |
| Focused benchmark/site QA | CP25 report records benchmark, website Performance, desktop/mobile, and future-version checks as passing. | Documented pass; no reruns. |
| CI on candidate SHA | CP25 report says CI #184 was only the verified baseline and no CI ran on the CP25 commits. | Not verified for candidate; release blocker. |

The local Windows save results show these preserved item totals:

| Save | Inventory | Structures |
|---|---|---|
| v0.12.0 | plans ×2, wood 1,060, stone 2,000, fiber 2,000, metal 2,000, campfire ×1, rock ×1, torch ×1 | 4 wooden foundations + 1 wooden wall; all 250/250 HP before and after |
| v0.11.0 | rock ×1, torch ×1, stone ×240 | none before or after |
| v0.9.1 | rock ×1, torch ×1, wood ×300 | none before or after |

The load positions changed by less than 0.00002 on X/Z and about −0.00528 on Y. This small observed delta is recorded, but the available protocol does not establish whether it comes from migration or simulation initialization. The external save manifest and result JSON are at `../../outputs/player-saves/`.

## Stored Windows performance comparison

The following values come from `../../outputs/performance/common-scene-comparison.json`; they were not measured again. Both builds used the static Coast main-menu preview, seed `731942`, High preset, render scale 1×, VSync on, the same visible Chrome 158 instance, and the NVIDIA RTX 5060 ANGLE D3D11 renderer. The display was 2560×1440, but the browser content viewport was 2544×1345 at DPR 1.

| Version | Measured run | Average FPS | P95 interval | 1% low |
|---|---:|---:|---:|---:|
| v0.15.0 | 1 | 162.43 | 6.2 ms | 82.12 |
| CP25 | 1 | 162.93 | 6.2 ms | 82.13 |
| v0.15.0 | 2 | 162.77 | 6.2 ms | 82.13 |
| CP25 | 2 | 142.50 | 12.2 ms | 47.18 |
| v0.15.0 | 3 | 149.70 | 12.1 ms | 54.51 |
| CP25 | 3 | 129.20 | 12.2 ms | 44.91 |

Mean of the three run-level average FPS values: **158.30 FPS for v0.15.0 vs. 144.88 FPS for CP25 (−8.5%)**. Run 1 is effectively tied. Runs 2 and 3 fall substantially for both versions, while CP25 is slower in each. The two later P95s are about 12.1–12.2 ms, roughly double the 6.2 ms refresh interval; the 1% lows also deteriorate sharply.

The display was nominally 165 Hz and VSync was enabled. Quick and Cinematic results near 165 FPS are therefore refresh-capped or scheduling-capped; they do not prove GPU headroom. The common-scene series is consistent with a possible CP25 regression, but the large within-series pacing change in both versions, the smaller-than-requested content viewport, and lack of GPU timer queries prevent attributing the difference to the candidate. Treat it as a warning requiring performance sign-off, not as a definitive GPU regression measurement. The Mac measurements in the CP25 report use another machine/protocol and are not comparable to this Windows pair.

## Findings

### CP26-01 — Performance charts can combine incompatible captures

- **Severity:** P1 — data-integrity risk when performance results are published.
- **File:** `website/js/main.js` (`latestRunsByVersion`, line 77; chart rendering around line 70).
- **Problem:** Charts retain only the latest record per `gameVersion`, without grouping by hardware, renderer, settings, protocol, route, or viewport. With the default “All” filters, different configurations from the same game version can replace one another and appear in a single version trend. The scene comparison later rejects incompatible pairs, but the overview charts do not.
- **Recommendation:** Group chart series by a complete capture-compatibility key, or require one selected hardware/settings/protocol/route tuple and label it. Keep the public benchmark data empty until then.
- **Blocks v0.16.0 release?** Not if no performance data is published; it blocks publishing or relying on mixed-configuration charts.

### CP26-02 — Windows comparison suggests a possible frame-pacing regression

- **Severity:** P1 — blocks performance sign-off, not proof of a release regression.
- **File:** `src/benchmark/metrics.ts`; stored run data: `../../outputs/performance/common-scene-comparison.json`.
- **Problem:** The candidate averages 144.88 FPS vs. 158.30 FPS in v0.15.0 (−8.5%); its later runs have lower FPS and 1% lows. Both versions also degrade between repetitions. The measurement is RAF timing with VSync and not a GPU timer, and the browser viewport was 2544×1345 rather than the requested 2560×1440 content area.
- **Recommendation:** Do not publish this as a definitive hardware regression or a performance claim. Keep the series labeled indicative; resolve acceptance with a technically comparable measurement setup before signing off performance.
- **Blocks v0.16.0 release?** Yes for performance sign-off; the measurements alone do not prove the source caused the decline.

### CP26-03 — Candidate has no recorded CI run

- **Severity:** P1 — release blocker.
- **File:** `docs/CHECKPOINT-25-REPORT.md` (validation/readiness sections).
- **Problem:** The report says CI #184 validated only the baseline and no CI ran on the five CP25 commits. Passing local tests/build does not replace CI on the exact candidate SHA.
- **Recommendation:** After technical review, run the full required CI against the exact approved candidate SHA and record the result. Do not treat the baseline CI as candidate CI.
- **Blocks v0.16.0 release?** Yes.

### CP26-04 — CP25 validation report is out of date relative to later Windows evidence

- **Severity:** P1 — release-sign-off traceability blocker.
- **File:** `docs/CHECKPOINT-25-REPORT.md`; Windows results under `../../outputs/tech-tree/` and `../../outputs/player-saves/`.
- **Problem:** At the CP26 review date, the committed report called Tech Tree QA blocked and said actual owner saves were unavailable. Later local Windows artifacts record Tech Tree 49/49 and load/save/reload of all three real saves. The Tech Tree JSON does not contain a source SHA, while the save result has stronger candidate provenance.
- **Recommendation:** The CP27 Windows addendum now reconciles the chronology, candidate context, machine/renderer claims and save hashes without rewriting the earlier Mac result. Add the source SHA directly to Tech Tree result JSON in future QA runs.
- **Blocks v0.16.0 release?** This documentation mismatch is reconciled. The Tech Tree artifact’s missing self-contained SHA remains a traceability warning; candidate CI and performance sign-off are separate release blockers.

### CP26-05 — Automated PNGs and QA manifest are committed against repository guidance

- **Severity:** P2 — repository hygiene.
- **File:** `AGENTS.md`; `docs/screenshots/cp25-verified/`; `docs/screenshots/cp25-final2/`.
- **Problem:** `AGENTS.md` says generated screenshots and QA artifacts should not be committed, but commit `3cd7343` tracks benchmark route screenshots, a manifest, and website QA captures.
- **Recommendation:** Preserve the evidence as CI artifacts or in the designated ignored output location, and align the docs policy or tracked-artifact exception explicitly. Do not delete the only evidence before replacing it.
- **Blocks v0.16.0 release?** No; resolve before future checkpoint commits or document an explicit exception.

### CP26-06 — Site generation mutates tracked source data

- **Severity:** P2 — reproducibility/working-tree risk.
- **File:** `scripts/build-project-site.mjs` (writes `website/data/versions.json` and `website/data/development.json`, around lines 34 and 42).
- **Problem:** Running the site build rewrites tracked input files in `website/` before copying them to the output directory. A local build can therefore dirty the source checkout or update its release snapshot as a side effect.
- **Recommendation:** Generate derived JSON directly in the output tree, or document and separately validate the intentional source-data regeneration. Add a check that a normal build does not unexpectedly alter tracked inputs.
- **Blocks v0.16.0 release?** No, but it can create accidental local diffs.

### CP26-07 — Benchmark chooser declares a modal without modal focus behavior

- **Severity:** P2 — accessibility issue.
- **File:** `src/ui/UI.ts` (`showBenchmarkModeChooser`).
- **Problem:** The chooser is a `section` with `role="dialog"` and `aria-modal="true"`, but the code does not move focus into it, trap keyboard focus, or restore focus to the opener. This can leave keyboard users interacting with the covered menu while assistive technology is told the dialog is modal.
- **Recommendation:** Use a native `<dialog>` or implement focus entry, focus containment, background inertness, ESC/back behavior, and focus restoration.
- **Blocks v0.16.0 release?** Not a functional blocker; fix before claiming the benchmark dialog is fully accessible.

### CP26-08 — Duplicate release-count assignment

- **Severity:** P3 — harmless cleanup.
- **File:** `website/js/main.js` (lines 15–16).
- **Problem:** `#release-count` receives the same text twice during site initialization.
- **Recommendation:** Remove the duplicate assignment.
- **Blocks v0.16.0 release?** No.

## Release decision at CP26 review time

The exact candidate has successful documented unit/build/security evidence, later Windows Tech Tree and three-save results, and good benchmark-history/state-isolation safeguards. However, the checked-in CP25 report still describes those later gates as blocked/missing, no CI result is recorded for the exact five-commit candidate, and the Windows comparison is too unstable and constrained to sign off performance. The website trend chart also needs compatibility-aware grouping before real performance records are published.

**NOT READY.** Keep v0.16.0 unpublished until candidate CI passes, validation provenance is reconciled, and performance sign-off is explicitly resolved. At the CP26 review point, no release, tag, branch, Pages, source, or save changes were made.

## CP27 evidence update — 2026-12-06

This addendum updates the CP26 findings from later saved Windows evidence and static source review. No benchmark or QA was rerun.

- **Tech Tree:** `../../outputs/tech-tree/results.json` records 49/49 and zero console errors. The test script launches headless Playwright Chromium with `TIDELAND_QA_ANGLE=d3d11`; the result JSON does not embed the tested SHA or actual renderer. A separate visible-Chrome WebGL probe returned the RTX 5060 ANGLE D3D11 renderer. The latter is not proof of the headless run’s renderer.
- **Real saves:** `../../outputs/player-saves/migration-results.json` records candidate `f8c3373…`; all three owner saves passed isolated load/save/reload with inventory and structures preserved. The source manifest records per-save hashes; the original export was reported hash-identical before/after. Exact totals and position deltas are in the CP25 Windows addendum.
- **Performance:** The saved common-scene JSON reports 158.30 FPS mean across three v0.15.0 run averages and 144.88 across CP25, −8.5%. The static menu scene does not execute the Cinematic route interpolation or the benchmark’s periodic live UI update. CP25 adds route preparation before measurement, weather-state snapshot/restore, render-stat sampling and camera-curve evaluation only while a benchmark is active; it does not change world generation, world meshes/materials, render passes, or the normal weather update path. These code changes cannot explain the static-menu result via the active route path. The source diff does not establish a cause for the observed variance or FPS difference. `requestAnimationFrame` timing, VSync, viewport mismatch, and run-to-run drops in both builds prevent a GPU-regression conclusion.
- **Current finding disposition:** CP26-01 (compatibility grouping in website charts), CP26-03 (no CI on candidate), CP26-05 (tracked QA images contrary to `AGENTS.md`), CP26-06 (site generation rewrites tracked input JSON), CP26-07 (benchmark chooser focus handling), and CP26-08 (duplicate release-count assignment) remain as recorded. CP26-02 remains a performance-signoff warning/blocker, not proven regression. CP26-04’s documentation mismatch is reconciled by the Windows addendum, with the Tech Tree SHA traceability caveat above.
- **Readiness at the CP27 evidence update: NOT READY.** Candidate CI had not yet been recorded at that point, and the stored performance data did not resolve sign-off. Superseded by the dated CP28 disposition below.

## CP28 disposition — 2026-12-06

The CP26 finding that candidate CI was missing is resolved: automated GitHub Actions run #185 completed successfully on `c4900c93964702ab6b31bc3e22e29b2adb2de583`. It passed validation, unit tests, production build, both browser-save QA scopes, Interface QA at both desktop resolutions, and the complete 15-version historical archive gate. The existing Tech Tree result records 49/49 on the same game code; the specialized route was not rerun and is not a separate job in CI #185.

The performance finding remains a warning, not a demonstrated candidate regression. The −8.5% comparison is a small, VSync-on `requestAnimationFrame` sample of the static menu preview at 2544×1345 content size; both builds had run-to-run drops and no GPU timer was used. The cause remains unknown, and the values must not be published as representative gameplay or GPU performance.

The current candidate is **READY WITH WARNINGS** for final approval. CI is complete; performance remains inconclusive. Keep public benchmark data empty and do not treat this report as authorization to merge, tag, publish, or deploy.

## CP29 superseding disposition (2026-12-06)

The conclusions above are historical to their respective checkpoints. The exact v0.16.0 candidate `238a3fd805c5b4589a8c6efb0a7a985016e33d41` subsequently passed GitHub Actions CI #186 (5/5 jobs). A fresh CP29 Tech Tree run passed 49/49 on headed Chrome with ANGLE / NVIDIA RTX 5060 / Direct3D 11. The controlled five-run-per-version comparison measured 242.12 FPS (v0.15.0) versus 242.41 FPS (candidate, +0.12%), with 19.28 ms average p95 interval for both. Order effect limits the comparison; this does not prove a gain or rule out gameplay-specific regression. Current disposition: **READY WITH WARNINGS**. See [CP29 report](CP29-REPORT.md), which supersedes earlier release-readiness statements while retaining their historical outcomes.
