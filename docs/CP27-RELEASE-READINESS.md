# CP27 — v0.16.0 Release Readiness

**Date:** 2026-12-06`r`n**Decision scope:** Status at the CP27 review point; current disposition is recorded in the CP28 addendum below.
**Candidate:** `f8c33733fa02ed6dd4cb9eecaabc0b447b2995cb`
**Development branch:** `dev/v0.16.0-interface`
**Decision at CP27 review time:** **NOT READY** (superseded by the CP28 disposition below)

This report consolidates existing CP25 records and Windows output files for a release decision. No test, browser QA, build, npm audit, or benchmark was run for CP27. No game code, dependencies, save, tag, Release, or public deployment was changed.

## Confirmed candidate and repository state

- The five CP25 commits remain unchanged and reachable from the exact candidate SHA. They cover the Cinematic benchmark, metrics/history validation, website performance/future-version support, CP25 reporting/artifacts, and report formatting.
- The CP25 candidate was fast-forwarded locally onto `dev/v0.16.0-interface` in an isolated clean checkout. The pre-existing no-checkout worktree and its staged deletions were left untouched. The only commit created for CP27 is a documentation commit; nothing was pushed.
- As of the CP27 review point, no CI run was recorded for `f8c3373`; CI #184 covered only the prior baseline. This was later superseded by CI #185 on the same game code, as documented below.
- Release metadata remains `0.15.0 / EA-15.0`; there is no v0.16.0 tag, GitHub Release, or Pages deployment. Website `benchmarks.json` remains empty of public performance results.

## Evidence status

| Area | Existing result | Evidence level / remaining caveat |
|---|---|---|
| Unit tests | 623/623 across 65 files, documented PASS | CP25 macOS report, not rerun for CP27. |
| Interface QA | 31/31 at 1280×720 and 1920×1080, documented PASS | CP25 report; not rerun. |
| Tech Tree | 49/49, zero recorded console errors | Later Windows local automated headless Playwright run with D3D11 requested. JSON omits candidate SHA and renderer; it is not hardware performance evidence. Earlier macOS replay timeout remains documented as historical, later result is in the CP25 Windows addendum. |
| Actual player saves | v0.12.0, v0.11.0, and v0.9.1 load/save/reload passed from isolated copies | Candidate SHA appears in migration result JSON. Inventory and structures persisted. Original export SHA matched before/after according to the test-session record. |
| Production build | PASS documented; Windows candidate production build also completed | Not rerun. Existing large bundle warning: main JS about 3.60 MB / 1.23 MB gzip. |
| Security audit | `npm audit` and `npm audit --omit=dev`: 0 vulnerabilities, documented | CP25 macOS report; not rerun for CP27. CP25 changes add scripts, not dependency versions; package lock is unchanged. |
| Focused benchmark/site QA | PASS documented: benchmark functional QA, website Performance, desktop/mobile, future-version site | This is functional QA, not hardware performance evidence. Not rerun. |
| Candidate CI and historical archive CI | No CI on the exact CP25 candidate is recorded | Release blocker. Earlier historical CI/archive results are not candidate-SHA evidence. |

### Windows QA classification

The requested Windows machine was Intel Core i5-11400F, NVIDIA GeForce RTX 5060, 32 GB RAM, Windows 11 Pro build 26200, Chrome 158. The visible benchmark browser’s WebGL probe returned NVIDIA RTX 5060 through ANGLE Direct3D11. The physical screen was 2560×1440; the Chrome content viewport was only 2544×1345 at DPR 1.

Tech Tree and save tests used headless Playwright Chromium with `TIDELAND_QA_ANGLE=d3d11`. The Tech Tree result file does not record its actual renderer. The separate visible Chrome probe is proof of the visible benchmark session’s renderer, not proof for every headless browser context. Benchmark values are `requestAnimationFrame` timing, not GPU timer queries. With VSync on and a nominal 165 Hz display, results near 165 FPS are refresh-capped or unknown. These are hardware-rendered browser observations, not direct GPU throughput measurements.

## Save compatibility

The original player export remained untouched. The input copy has SHA-256 `f3736f2113921ad3b5b09432200bc7a85de8a7b398cad81ee56632ef08ecc905`; the Windows test-session record reports the original file hash as `F3736F2113921AD3B5B09432200BC7A85DE8A7B398CAD81EE56632EF08ECC905` both before and after testing.

| Source save | Seed | Inventory preserved | Structures preserved | Position delta after reload (ΔX, ΔY, ΔZ) | Per-save source SHA-256 |
|---|---:|---|---|---|---|
| v0.12.0 | 552955253 | `plan` ×2, `wood` 1060, `stone` 2000, `fiber` 2000, `metal` 2000, `campfire` ×1, `rock` ×1, `torch` ×1 | 5 total: 4 wooden foundations + 1 wooden wall; each 250/250 HP | (+0.000010, −0.005278, +0.000007) | `52bcc33d13c56f5943213a8fa2448f9df69a0be6e01ab91488349b97ece321ae` |
| v0.11.0 | 676767 | `rock` ×1, `torch` ×1, `stone` 240 | 0 → 0 | (+0.000002, −0.005281, +0.000004) | `1e247075fffda5ae0459e5099f803de8e2a117b580418ba31951dcf1dfb024ee` |
| v0.9.1 | 590690170 | `rock` ×1, `torch` ×1, `wood` 300 | 0 → 0 | (+0.000002, −0.005278, +0.000012) | `8885e337ef80bf252e5886017406748bb23485b26a667b765e727302629618a2` |

Health, hunger, and thirst were 100 and remained unchanged. The small position delta is approximately 5.3 mm vertically and at most 0.02 mm on X/Z; the artifacts do not establish whether the delta is migration or world/simulation initialization. There was no observed inventory, structure, or health migration change. Full results and source manifest are under `work/cp25-windows/outputs/player-saves/`.

## Stored performance results

### Static common scene: v0.15.0 vs CP25

Saved JSON: `work/cp25-windows/outputs/performance/common-scene-comparison.json`. Same visible Chrome session, seed `731942`, static Coast menu island preview, menu camera motion off, High preset, render scale 1×, VSync on. Each build had one warmup and three measured runs.

| Build | Run | Average FPS | P95 interval | 1% low |
|---|---:|---:|---:|---:|
| v0.15.0 | warmup | 163.05 | 6.2 ms | 82.31 |
| CP25 | warmup | 160.75 | 6.2 ms | 80.57 |
| v0.15.0 | 1 | 162.43 | 6.2 ms | 82.12 |
| CP25 | 1 | 162.93 | 6.2 ms | 82.13 |
| v0.15.0 | 2 | 162.77 | 6.2 ms | 82.13 |
| CP25 | 2 | 142.50 | 12.2 ms | 47.18 |
| v0.15.0 | 3 | 149.70 | 12.1 ms | 54.51 |
| CP25 | 3 | 129.20 | 12.2 ms | 44.91 |

Mean of the three run-level average FPS values is 158.30 for v0.15.0 versus 144.88 for CP25 (**−8.5%**). Run 1 is tied within measurement noise; both builds lose performance later, while CP25 drops more on runs 2 and 3. P95 doubles to about 12.1–12.2 ms in the affected repeats and the 1% lows worsen. The result is a warning, not proof of a candidate-caused regression: the variation also occurs in the baseline, the browser viewport was 2544×1345, VSync was enabled, and no GPU timer was used.

### CP25 Quick and Cinematic protocols

The independent Quick run recorded **164.47 FPS average**, **123.76 1% low**, **6.20 ms P95**, and **6.08 ms average frame interval**. Scene average FPS / 1% low / P95: Coastal Awakening 164.84 / 147.28 / 6.20 ms; Into the Wilderness 163.16 / 82.24 / 6.20 ms; Forgotten Settlement 164.67 / 135.69 / 6.20 ms; After Dark 164.67 / 135.50 / 6.20 ms; Against the Storm 165.00 / 161.03 / 6.10 ms; The Island 164.50 / 125.31 / 6.20 ms.

Cinematic had one warmup at 164.52 FPS, 1% low 125.42, P95 6.20 ms. Three measured six-scene runs:

| Run | Average FPS | 1% low | P95 | Average frame interval |
|---|---:|---:|---:|---:|
| 1 | 164.99 | 158.07 | 6.20 ms | 6.061 ms |
| 2 | 165.00 | 159.16 | 6.20 ms | 6.061 ms |
| 3 | 164.98 | 157.87 | 6.20 ms | 6.061 ms |

Mean per-scene values over the measured runs (average FPS / 1% low / P95): Coastal Awakening 164.98 / 158.04 / 6.20 ms; Into the Wilderness 164.97 / 156.08 / 6.20 ms; Forgotten Settlement 165.00 / 159.00 / 6.20 ms; After Dark 165.00 / 159.31 / 6.20 ms; Against the Storm 165.00 / 158.88 / 6.20 ms; The Island 165.00 / 159.27 / 6.20 ms.

The moving Cinematic routes render the actual seeded island with different weather and time of day; they are not a common scene with v0.15.0 and are not gameplay camera traces. Do not compare their near-165 FPS results directly to the static-menu series. VSync/165 Hz explains a likely cap but does not demonstrate GPU headroom. The stored Windows set contains 13 benchmark records; none were repeated for CP27.

### Static CP25 diff performance assessment

The CP25 code changes add benchmark route generation, camera-curve evaluation, scene weather/time setup, periodic overlay updates, renderer-stat sampling, and weather/camera state snapshots. These are executed only when a benchmark starts, mostly before measured phases or inside the benchmark-only loop. The measured static menu preview does not exercise Cinematic route interpolation or the benchmark overlay. `Weather.ts` adds capture/restore methods without changing the existing weather update/render behavior. The diff does not alter world generation, game-world meshes/materials, render passes, or dependency versions; `package-lock.json` is unchanged. The extra menu entry and normal-loop benchmark-null checks are not a demonstrated cause of the static-scene drops. The reviewed diff supplies no profiler data or causal proof. **Cause remains unknown.**

## Historical version and security status

- The candidate checkout contains **15 semantic version tags**: v0.7.7, v0.7.8, v0.7.9, v0.8.0, v0.9.0, v0.9.1, v0.9.2, v0.9.3, v0.10.0, v0.11.0, v0.12.0, v0.13.0, v0.14.0, v0.14.1, and v0.15.0. The official project-site data lists all 15 historical versions; v0.15.0 is the latest public Release. The three earliest tags v0.7.7, v0.7.8 and v0.7.9 are documented as draft-only without published GitHub Releases; the saved GitHub snapshot records 12 Releases.
- Earlier repository audit records **13 `archive/branch/*` snapshot tags** and an archive bundle SHA-256 `43f4d41d996ca1e9d75d7e739104b693c0ae3e9dccc892505101785320cdf674`. This CP27 pass did not re-run bundle verification, archive browser QA, or CI; no historical ref was changed.
- CP25’s recorded `npm audit` and `npm audit --omit=dev` both found 0 vulnerabilities. This is the documented CP25 audit result, not a new CP27 audit. CP25 changed npm scripts only and did not update dependency versions or the lockfile. No new dependency was introduced.

## Release blockers and remaining warnings

1. **No candidate CI:** the exact CP25 SHA has no recorded CI run. Validate it through the required pipeline after authorization, including the archive gate.
2. **Performance sign-off unresolved:** the static common-scene mean is −8.5%, later runs have poor pacing in both builds, and the run setup cannot attribute the drops. No representative gameplay/GPU baseline exists.
3. **Website charts:** `website/js/main.js` groups chart points only by game version when choosing the latest run. If public data includes several hardware/settings/protocol configurations for one version, the overview can mix incompatible configurations. The scene comparison guards compatibility, but overview chart grouping should be fixed or constrained before publishing benchmark results.
4. **Tech Tree provenance:** the later 49/49 result exists, but its JSON omits source SHA and renderer. Windows context ties it to the candidate, but future evidence should embed these values.
5. **UI/repository warnings from CP26:** benchmark chooser focus containment is missing; the site build rewrites tracked source JSON; generated QA images/manifests are committed despite `AGENTS.md`; `website/js/main.js` has a duplicate release-count assignment. These do not replace the two main release gates above.

## Decision

Save compatibility and local browser functional QA are positive. The known audit found no vulnerabilities; metadata and public state remain safely at v0.15.0. At the CP27 review point, CI had not yet validated the candidate. The unstable, capped RAF data did not sign off performance or establish regression cause. The dated CP28 addendum records the later successful candidate-code CI.

**NOT READY at CP27.** At that review point CI was outstanding. This historical recommendation is superseded by the CP28 addendum; keep the performance warning and do not publish its measurements as definitive GPU benchmarks. Do not publish the Windows animation-frame values as definitive GPU benchmarks.

## CP28 disposition — 2026-12-06

The CP27 readiness decision reflected the state before CP28 integration. The final candidate code has since passed CI #185 on `c4900c93964702ab6b31bc3e22e29b2adb2de583`: validate/unit/build, browser save QA for world and save, Interface QA, archive build/browser QA across all 15 semantic versions, and unchanged historical refs. CI did not define a separate Tech Tree job; the already documented 49/49 Tech Tree run covers the same game code and was not rerun.

The measured −8.5% static menu-preview difference remains inconclusive. It uses three runs per version, VSync, a 2544×1345 browser content viewport, and browser `requestAnimationFrame` timing. Both versions vary between repetitions, the later candidate runs are lower, the Cinematic data is a separate protocol near the 165 Hz cap, and no causal or GPU-timer evidence exists. No benchmark results have been published on the website.

**Current candidate status: READY WITH WARNINGS for final approval.** Technical review and CI are complete; the uncertain performance signal remains disclosed. This does not publish v0.16.0 or authorize merge, tag, Release, or Pages deployment.

## CP29 superseding disposition (2026-12-06)

The conclusions above are historical to their respective checkpoints. The exact v0.16.0 candidate `238a3fd805c5b4589a8c6efb0a7a985016e33d41` subsequently passed GitHub Actions CI #186 (5/5 jobs). A fresh CP29 Tech Tree run passed 49/49 on headed Chrome with ANGLE / NVIDIA RTX 5060 / Direct3D 11. The controlled five-run-per-version comparison measured 242.12 FPS (v0.15.0) versus 242.41 FPS (candidate, +0.12%), with 19.28 ms average p95 interval for both. Order effect limits the comparison; this does not prove a gain or rule out gameplay-specific regression. Current disposition: **READY WITH WARNINGS**. See [CP29 report](CP29-REPORT.md), which supersedes earlier release-readiness statements while retaining their historical outcomes.
