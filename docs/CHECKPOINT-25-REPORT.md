# Tideland Checkpoint 25 — Cinematic Benchmark 2.0

- **Date:** 2026-12-06 (Europe/Prague)
- **Branch:** `dev/v0.16.0-interface`
- **Baseline:** `5b6de90707c85cd0309538f16ebcb3dd2e807a03`
- **Local CP25 implementation:** `4d48056`, `e05b91e`, `bec5f3c`
- **Publication:** No push, new CI run, release, tag, or Pages deployment was performed. The owner requested technical review before pushing.

## Readiness at CP25 report time (superseded by CP28 addendum)

- **CP25 local implementation: WAITING.** Core, website, benchmark, unit and build checks passed, but the final Tech Tree save/reload replay timed out under headless SwiftShader. Diagnose and rerun that browser gate before calling CP25 ready for technical review.
- **Remote CI on CP25: WAITING.** CI #184 is the verified baseline only; it does not cover the CP25 commits. CI must run after owner/technical-lead review and a later authorized push.
- **Public v0.16.0 release: NOT READY.** Metadata, public release data and website benchmark results remain at v0.15.0 / empty results. Matched representative performance baselines and isolated owner-save validation are still outstanding.

## Implemented

### Cinematic Benchmark 2.0

- Added separate Quick and Cinematic protocols. Quick traverses the six representative scenes in approximately 40 seconds; Cinematic measures six 20-second scenes (120 seconds total) plus warmup and transitions. Protocol IDs are distinct and old result records remain readable without allowing incompatible comparisons.
- Added deterministic Catmull–Rom camera routes in the actual seeded island (seed `731942`), route version `2.0.1`, fixed scene time/weather and terrain/obstacle clearances. The benchmark uses the existing terrain, foliage, materials, ocean, structures/POIs, weather and day/night systems. It does not create an alternate rendered benchmark world or use pre-rendered video.
- Added a localized, low-obstruction benchmark overlay, scene number/title, FPS/average/frametime, progress, remaining time and ESC cancellation. Standard survival HUD is hidden for the run.
- Measurements use raw browser animation-frame timestamps; game `dt` clamping does not hide slow frames. Warmup, transitions and pauses are excluded from measured intervals. Severe interruption invalidates the run and stores a reason. Metrics include average/minimum/maximum FPS, 1% lows, p95 and average frametime, scene-level aggregation, calls, triangles and the full interval graph.
- Hardened comparison compatibility and percentages, history validation, old-format reads, size/range/scene checks, QA-only import rejection, optional scene captures outside measurement, JSON import/export and local-only history.
- Cancellation/completion restore time, weather, camera, FOV, capture pause and app presentation; benchmark execution does not write saves/settings or upload hardware information.

### Website and release hardening

- Removed the exact-15-version build assumption. Isolated future-version regression used 16 semantic tags including simulated v0.16.0, confirmed its exact source SHA and historical links, selected it as the latest tag, kept v0.15.0 as latest published Release, and preserved the root game, `/versions/` and `/project/` paths in Pages assembly.
- Completed the Performance section with FPS, 1% low and p95 charts; compatible scene comparisons; protocol, hardware and settings filters; percentage changes and comparable screenshot links. Synthetic points are visibly QA-only fixtures. `website/data/benchmarks.json` remains empty until reviewed representative results exist.
- Prepared unreleased v0.16.0 notes at [docs/releases/v0.16.0.md](releases/v0.16.0.md). Source metadata remains `0.15.0 / EA-15.0`.

## Validation results

All commands ran on macOS Apple Silicon with Node.js `22.23.5`, npm and Playwright Chromium. Unit tests ran alone, without browser QA.

| Check | Result |
|---|---|
| `npm ci` | PASS; native macOS install, 58 packages installed, 59 audited, 0 vulnerabilities |
| `npm test` (final CP25 tree) | PASS; 623/623 tests across 65/65 files; 150.59 s, one worker |
| `npm run build` (final CP25 tree) | PASS; TypeScript and Vite production build. Existing large main chunk advisory remains (~3.60 MB / 1.23 MB gzip). |
| `node scripts/verify-release-metadata.mjs` | PASS; `0.15.0 / EA-15.0 / 2026-12-05` |
| `npm audit` | PASS; 0 vulnerabilities |
| `npm audit --omit=dev` | PASS; 0 vulnerabilities |
| Benchmark unit tests | PASS; 7/7 (`npx vitest run tests/unit/gameplay/benchmark.test.ts`) |
| Quick/Cinematic functional browser QA | PASS; six distinct routes, route clearance, cancellation/state restoration, save/settings isolation, JSON export/import validation, QA-only rejection, no unexpected page/console errors |
| Tech Tree QA | BLOCKED on final CP25 replay. The first system Chrome replay lost its page context under SwiftShader. Playwright Chromium retry passed 11 assertions through Workbench II research, then timed out waiting for the saved world to return to `playing` during the save/reload stage. After closing the visible benchmark browser, another replay timed out during initial browser-state startup before assertions. The earlier CP24 run passed 49/49, but that is not a pass on the current CP25 SHA. |
| Interface 2.0 QA | PASS; 31/31 assertions at 1280×720 and 1920×1080; no console errors |
| Website Performance QA | PASS; all three charts, labelled fixtures, six compatible scene rows, public empty state and no JS errors |
| Website desktop/mobile QA | PASS; 1440×1000 and 390×844, links/navigation/data/gallery/filters and no page/console errors |
| Future-version site regression | PASS; simulated 16th release, exact tag SHA, latest tag vs published Release, Pages path preservation |
| Archive backup | PASS; `git bundle verify` and SHA-256 confirmed; see below |

Checkpoint 25 browser screenshots in `docs/screenshots/cp25-verified/` were captured by the automated route QA with SwiftShader. They are **functional QA images**, not hardware performance evidence. Their manifest records each scene, seed, route version, exact source commit, camera clearance and environment. The actual Mac browser run was visually checked, but its screen captures were not exported to files.

### Screenshot index

- Scene 01, Coastal Awakening: [scene-coastal-awakening.png](screenshots/cp25-verified/scene-coastal-awakening.png)
- Scene 02, Into the Wilderness: [scene-into-the-wilderness.png](screenshots/cp25-verified/scene-into-the-wilderness.png)
- Scene 03, Forgotten Settlement: [scene-forgotten-settlement.png](screenshots/cp25-verified/scene-forgotten-settlement.png)
- Scene 04, After Dark: [scene-after-dark.png](screenshots/cp25-verified/scene-after-dark.png)
- Scene 05, Against the Storm: [scene-against-the-storm.png](screenshots/cp25-verified/scene-against-the-storm.png)
- Scene 06, The Island: [scene-the-island.png](screenshots/cp25-verified/scene-the-island.png)
- Quick results screen: [benchmark-results-quick-qa.png](screenshots/cp25-verified/benchmark-results-quick-qa.png)
- Website Performance public empty state: [website-performance-empty.png](screenshots/cp25-final2/website-performance-empty.png)
- Website labelled fixture chart QA: [website-performance-fixture-qa.png](screenshots/cp25-final2/website-performance-fixture-qa.png)

The site fixture screenshot is explicitly a QA fixture and must not be used as a public performance result. Actual Mac screenshots shown in the browser could not be saved to the report directory through the available browser download surface.

## Visible Mac browser benchmark observations

All runs completed all six production-duration routes at route `2.0.1`, seed `731942`, on the same visible browser profile and settings. The app still identifies itself as v0.15.0 because release metadata was intentionally not bumped. Run provenance therefore reports source `5b6de90707c8-dirty`; the checked-out CP25 implementation SHA is recorded separately in this report and the screenshot QA manifest.

| Run | Average FPS | Min / max FPS | 1% low | p95 frame interval | Average interval |
|---|---:|---:|---:|---:|---:|
| Quick | 42.6 | 29.1 / 64.1 | 29.1 | 33.9 ms | 23.46 ms |
| Cinematic 1 | 38.8 | 29.1 / 64.5 | 29.1 | 34.2 ms | 25.74 ms |
| Cinematic 2 | 46.8 | 28.3 / 68.5 | 28.5 | 33.4 ms | 21.36 ms |
| Cinematic 3 | 47.2 | 28.3 / 68.5 | 28.6 | 33.4 ms | 21.19 ms |

Conditions reported by the application: canvas `2048×1152`, DPR `1.6`, High preset, render scale `1×`, VSync ON, Chrome `158.0.0.0`, ANGLE Metal renderer string `Apple M5`, WebGL browser animation-frame timing. The result is correctly labelled **refresh-capped or unknown / hardware-unverified**; the renderer string alone does not establish hardware, and these are not GPU timer-query measurements. The first Cinematic pass ran substantially slower than the later two, consistent with shader/cache warmup; therefore the observations are not a representative stable baseline and were not inserted into the public website data. The Quick and Cinematic protocols are not compared against one another.

No v0.15.0 matched comparison was possible: the old build does not implement route/protocol 2.0.1, and no comparable fixed-scene capture protocol was available in both builds. Do not interpret these numbers as a version regression or publish them as benchmark hardware results.

## Files changed

The three implementation commits changed these files:

- Benchmark runtime and UI: `src/app/GameApp.ts`, `src/benchmark/protocol.ts`, `src/benchmark/routes.ts`, `src/benchmark/history.ts`, `src/benchmark/metrics.ts`, `src/core/types.ts`, `src/survival/Weather.ts`, `src/ui/UI.ts`, `src/ui/style.css`.
- Benchmark QA and unit coverage: `scripts/qa/gameplay/benchmark-qa.mjs`, `scripts/qa/tech-tree/tech-tree-qa.mjs`, `tests/unit/gameplay/benchmark.test.ts`.
- Website semver/Performance: `scripts/build-project-site.mjs`, `scripts/qa/website/future-version-site-qa.mjs`, `scripts/qa/website/performance-site-qa.mjs`, `scripts/qa/website/project-site-qa.mjs`, `package.json`, `tests/fixtures/website-performance.json`, `website/css/style.css`, `website/data/development.json`, `website/data/roadmap.json`, `website/data/versions.json`, `website/index.html`, `website/js/main.js`.

Implementation commits:

1. `4d48056c80cf90e97b4cc80bd5898ccee9fc6f59` — cinematic protocols, route system, overlay, scene capture and benchmark QA.
2. `e05b91e8263bd0ab701ae25178354b828d0a9885` — measurement/history validation and isolation.
3. `bec5f3c2c0d3aaf92e58f31af4a57b43bfe61929` — future-semver site generation and Performance section.

This report commit also updates `docs/ROADMAP-WEB.md`, `docs/OVERNIGHT-PROGRESS.md`, adds this report and the v0.16.0 release-notes draft, and retains the documented QA screenshots. The final report commit SHA is shown in Git history after it is created.

## Preservation, saves and backup

- No changes to `main`, historical tags, branches, published Releases, production Pages or public v0.15.0 metadata. No deployment occurred.
- Automated save-isolation and cancellation checks passed in a disposable browser profile. A real owner-supplied save copy was not available for a manual load/save/reload check; no original player saves were opened or changed. Keep this as an outstanding release gate.
- Existing archive bundle: `../../outputs/Tideland-archive-refs-2026-12-05.bundle` (outside repository work tree). `git bundle verify` confirms complete history and refs. SHA-256: `43f4d41d996ca1e9d75d7e739104b693c0ae3e9dccc892505101785320cdf674`. Its isolated restore was previously verified with all 13 archive refs and `git fsck --full`. No suitable independent off-device destination was available for a second backup.
- Local site preview (when the existing local server is running): `http://127.0.0.1:4175/project/`. Rebuild site files with `node scripts/assemble-project-site.mjs site`, then serve `site/` locally with `python3 -m http.server 4175 --bind 127.0.0.1 --directory site`. This is not a production deployment.

## Remaining work and next steps

1. Diagnose the headless Tech Tree save/reload state timeout. Retry with loading-screen diagnostics under isolated Playwright Chromium; keep all existing crafting, research, cost, persistence and save assertions. Technical lead should review once that browser gate is resolved; then schedule an authorized ordinary push and CI on the exact final SHA. Do not push before review.
2. If a stable public benchmark baseline is desired, perform at least three matched runs after warmup under a documented uncapped, comparable hardware setup and a future protocol/version source. Preserve raw runs and screenshots; add reviewed data to the website only after the hardware and test conditions are substantiated.
3. Test a supplied owner save only from an isolated copy and verify load/save/reload, inventory, position and structures without changing the original.
4. Review release notes and CI branch conditions before separately approving any v0.16.0 release. Public release readiness remains **NOT READY**.

No v0.17.0 Graphics Overhaul work was started.

## Windows CP25 follow-up — 2026-12-06

This addendum records later Windows validation of the exact candidate `f8c33733fa02ed6dd4cb9eecaabc0b447b2995cb`. The preceding macOS results and their original limitations remain historical observations; this follow-up supersedes the earlier outstanding Tech Tree and owner-save gates only. It does not supply CI on this candidate or a conclusive GPU performance comparison.

### Windows environment and provenance

- Hardware: Intel Core i5-11400F, NVIDIA GeForce RTX 5060, 32 GB RAM, Windows 11 Pro build 26200. Supplied display setup: 2560×1440 at 165 Hz. Chrome 158.0.8127.108; NVIDIA driver reported as 32.0.16.2140 in the handoff (Windows WMI gave 621.40). Node.js 22.23.5 and npm 10.9.9.
- The handoff ZIP SHA-256 matched the expected value; all 15 listed handoff files matched `SHA256SUMS.txt`. The Git bundle verified, and its isolated candidate checkout resolved to the exact SHA above with a clean tree before QA.
- WebGL renderer was directly queried in the visible Chrome benchmark session: `ANGLE (NVIDIA, NVIDIA GeForce RTX 5060 (0x00002D05) Direct3D11 vs_5_0 ps_5_0, D3D11)`. No SwiftShader or WARP was reported by that probe. This proves the WebGL renderer used for that visible session, but not GPU execution time.
- Browser content viewport was 2544×1345 at DPR 1 while the physical display was 2560×1440. Results below must not be described as a full 2560×1440 content-viewport run.
- Automated Tech Tree and owner-save QA ran in headless Playwright Chromium with `TIDELAND_QA_ANGLE=d3d11`. The Tech Tree result JSON does not embed the source SHA or renderer string. The separate visible-Chrome RTX renderer probe does not retroactively prove the renderer of each headless QA context. Treat those as local automated browser QA, not as hardware performance tests.
- The performance measurements use `requestAnimationFrame` intervals. They were recorded while a visible Chrome WebGL context reported the RTX 5060, but they are not direct GPU timer-query measurements and remain refresh-capped or unknown with VSync enabled.

### Tech Tree and build

- Windows local Tech Tree QA: **49/49 assertions passed**, zero recorded application console errors. The route covers field-shirt crafting, research costs/unlocks, Workbench I–III progression, crafting queues and durability, combat/item effects, death, and save/reload persistence. This resolves the earlier functional replay timeout for the Windows run, but its result file does not self-identify the tested SHA; keep that provenance caveat visible.
- Exact CP25 candidate `npm ci` and production build completed successfully on Node 22. The build retains the existing large-chunk advisory (~3.60 MB / ~1.23 MB gzip). No source change was made during this QA.
- The 623/623 unit suite, 31/31 Interface QA and zero-vulnerability `npm audit` results remain documented in the macOS CP25 report. They were not rerun on Windows. The CP25 audit itself reports zero findings for both `npm audit` and `npm audit --omit=dev`; the CP25 diff changes package scripts but does not change dependency versions or `package-lock.json`.

### Real owner-save copy migration

Each source save was imported from a copy into an isolated browser context, loaded, saved to the test slot, and reloaded. Inventories and structures matched before/after. Position values reflect the loaded world after simulation initialization and differ slightly from the exported coordinates; this does not establish a migration defect.

| Source | Seed | Export position (X, Y, Z) | Position delta after reload (ΔX, ΔY, ΔZ) | Exact item totals | Structures |
|---|---:|---|---|---|---|
| v0.12.0 | 552955253 | (−369.268473, 43.736441, 267.589074) | (+0.000010, −0.005278, +0.000007) | `plan` ×2; `wood` 1060; `stone` 2000; `fiber` 2000; `metal` 2000; `campfire` ×1; `rock` ×1; `torch` ×1 | 4 wooden foundations + 1 wooden wall; all 250/250 HP before and after |
| v0.11.0 | 676767 | (−319.745638, 54.080186, 220.587719) | (+0.000002, −0.005281, +0.000004) | `rock` ×1; `torch` ×1; `stone` 240 | none before or after |
| v0.9.1 | 590690170 | (−63.641348, 4.452650, −465.925976) | (+0.000002, −0.005278, +0.000012) | `rock` ×1; `torch` ×1; `wood` 300 | none before or after |

All three saves had health, hunger and thirst at 100; these values were preserved. The position delta is primarily a ~5.3 mm vertical shift, with sub-0.02 mm X/Z differences. No inventory or structure migration changes were observed.

The original `Downloads/tideland-saves.json` export had SHA-256 `F3736F2113921AD3B5B09432200BC7A85DE8A7B398CAD81EE56632EF08ECC905` before and after the Windows QA according to the test-session record. Its working copy has the same SHA. Per-save input hashes are in `../../outputs/player-saves/source-manifest.json`; load/save/reload results, including candidate SHA, are in `../../outputs/player-saves/migration-results.json`. The source export and working copy were not edited.

### Windows performance data — separate protocols

All values below are read from the saved JSON in `../../outputs/performance/`. They are not new CP27 measurements. Setup was High, render scale 1×, VSync on, seed `731942`, Chrome 158, RTX 5060 ANGLE D3D11 reported by the separate visible-session WebGL probe, and a 2544×1345 browser content viewport. The supplied display refresh was 165 Hz.

#### Direct common-scene observation: v0.15.0 vs CP25

The only common scene available in both versions was the static Coast main-menu island preview, with menu camera motion off. Each build had one warmup followed by three measured repeats. It is not a gameplay camera route.

| Build | Run | Average FPS | P95 interval | 1% low |
|---|---|---:|---:|---:|
| v0.15.0 | warmup | 163.05 | 6.2 ms | 82.31 |
| CP25 | warmup | 160.75 | 6.2 ms | 80.57 |
| v0.15.0 | measured 1 | 162.43 | 6.2 ms | 82.12 |
| CP25 | measured 1 | 162.93 | 6.2 ms | 82.13 |
| v0.15.0 | measured 2 | 162.77 | 6.2 ms | 82.13 |
| CP25 | measured 2 | 142.50 | 12.2 ms | 47.18 |
| v0.15.0 | measured 3 | 149.70 | 12.1 ms | 54.51 |
| CP25 | measured 3 | 129.20 | 12.2 ms | 44.91 |

Mean of the three run-level average FPS values: v0.15.0 **158.30 FPS**, CP25 **144.88 FPS**, a **−8.5%** difference. The first pair is effectively tied. Both builds slow substantially in later repetitions; CP25 also has a much lower second measured run. This indicates possible frame-pacing trouble but does not prove a candidate regression. P95 rose from 6.2 to about 12.1–12.2 ms in the affected repeats. Animation-frame timing and VSync cannot separate GPU limits from browser/OS scheduling or other system interference.

#### CP25 Quick Benchmark

Single six-scene run: **164.47 average FPS**, **123.76 1% low**, **6.20 ms P95**, 6.08 ms average frame interval. Per-scene values (average FPS / 1% low / P95): Coastal Awakening 164.84 / 147.28 / 6.20 ms; Into the Wilderness 163.16 / 82.24 / 6.20 ms; Forgotten Settlement 164.67 / 135.69 / 6.20 ms; After Dark 164.67 / 135.50 / 6.20 ms; Against the Storm 165.00 / 161.03 / 6.10 ms; The Island 164.50 / 125.31 / 6.20 ms.

#### CP25 Cinematic Benchmark

One warmup was **164.52 FPS**, 1% low 125.42, P95 6.20 ms. The three measured whole-protocol results were:

| Run | Average FPS | 1% low | P95 | Average frame interval |
|---|---:|---:|---:|---:|
| measured 1 | 164.99 | 158.07 | 6.20 ms | 6.061 ms |
| measured 2 | 165.00 | 159.16 | 6.20 ms | 6.061 ms |
| measured 3 | 164.98 | 157.87 | 6.20 ms | 6.061 ms |

Mean per-scene results across the three measured runs (average FPS / mean scene 1% low / mean P95): Coastal Awakening 164.98 / 158.04 / 6.20 ms; Into the Wilderness 164.97 / 156.08 / 6.20 ms; Forgotten Settlement 165.00 / 159.00 / 6.20 ms; After Dark 165.00 / 159.31 / 6.20 ms; Against the Storm 165.00 / 158.88 / 6.20 ms; The Island 165.00 / 159.27 / 6.20 ms. These six cinematic routes use moving cameras and varied time/weather in the actual seeded island; they are not directly comparable to the static menu preview or to v0.15.0.

All observed Cinematic averages sit at the nominal 165 FPS refresh boundary with VSync on, so they are likely capped or scheduler-limited. They are not evidence of uncapped throughput or GPU headroom. The low 1% values in Quick also show that a high mean does not imply uniformly smooth frames.

The Windows artifacts contain 13 benchmark run records: two warmups plus six measured common-scene runs; one Quick run; and one Cinematic warmup plus three measured Cinematic runs. The separate CP25 Mac Cinematic observations in the main report used another machine and are not combined with or compared against this Windows series.

### Local previews and remaining limits

- Prepared CP25 production preview: `http://127.0.0.1:4174/`.
- Prepared official-site preview: `http://127.0.0.1:4175/project/`.
- The Windows screenshots and JSON are local artifacts, not CI artifacts and not committed with this addendum.
- The visible Chrome profile was temporarily set to disable menu motion on the local comparison origins, and the old-version seed field was set to `731942`. Restoration was not confirmed after the browser automation debugger detached. These are local site settings only; no player save was affected.
- No CI was run on CP25. The report's earlier statement that CI #184 only validated the baseline remains current. v0.16.0 metadata, tags, Releases, public benchmark data and Pages remain unchanged at v0.15.0 / empty results.

### Updated readiness

Windows local functional QA resolves the previously open Tech Tree replay and owner-save migration checks for this session. At the CP25 report date, candidate CI was absent. CP28 later ran CI #185 successfully on the same game code and the technical review approved the candidate. The Windows performance comparison remains an animation-frame observation in a smaller browser viewport, with substantial run variance, and is not a proven regression or a representative gameplay/GPU baseline.

## CP28 release-preparation disposition — 2026-12-06

The opening readiness bullets and the CP25-time conclusion above are historical snapshots, superseded for the current candidate by this dated disposition. The successful CP28 integration push was verified by CI #185 on `c4900c93964702ab6b31bc3e22e29b2adb2de583`; CP28, CP27 and CP26 after that push changed documentation only. The validated game code is therefore the same code used by the already documented Windows Tech Tree route.

The existing Tech Tree run recorded **49/49 assertions**. It was not repeated for final release preparation and is not a separate CI #185 job. The three actual saves and prior local interface checks remain documented above; CI #185 separately passed unit/build validation, both browser save scopes, Interface QA, and all 15 historical semantic versions.

**Current candidate status: READY WITH WARNINGS.** The −8.5% static-menu comparison remains inconclusive due to run variance, VSync, the smaller viewport, and animation-frame rather than GPU timing. It does not establish a regression. Do not publish those results on the public website. The candidate is prepared for final approval; no v0.16.0 tag, public Release, merge, or Pages deployment has been created.

## CP29 superseding disposition (2026-12-06)

The conclusions above are historical to their respective checkpoints. The exact v0.16.0 candidate `238a3fd805c5b4589a8c6efb0a7a985016e33d41` subsequently passed GitHub Actions CI #186 (5/5 jobs). A fresh CP29 Tech Tree run passed 49/49 on headed Chrome with ANGLE / NVIDIA RTX 5060 / Direct3D 11. The controlled five-run-per-version comparison measured 242.12 FPS (v0.15.0) versus 242.41 FPS (candidate, +0.12%), with 19.28 ms average p95 interval for both. Order effect limits the comparison; this does not prove a gain or rule out gameplay-specific regression. Current disposition: **READY WITH WARNINGS**. See [CP29 report](CP29-REPORT.md), which supersedes earlier release-readiness statements while retaining their historical outcomes.
