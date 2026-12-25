# CP02 / CP03-b Windows final QA

Date: 2026-12-19. Machine: Windows 11, Intel Core i5-11400F, NVIDIA GeForce RTX 5060, 32 GB RAM. Browser: headed Chrome 159.0.8154.110. Worktree: isolated and detached. Candidate: `59f82afd5e214a4f6e03082307167f207f005f58`, equal to `origin/dev/v0.19.0-player-experience` at the start of validation. No commit or push was made during the QA run documented below.

## Scope and repository safety

Read `AGENTS.md`, `docs/WORKFLOW-RULES.md`, `docs/V0.19.0-PLAYER-EXPERIENCE-PLAN.md`, CP02 worklog and CP03 viewmodel prototype worklog. Validation was performed in `C:/Users/rcz97/.codex/worktrees/cp02-cp03-final-validation/Tideland`. The baseline build was made in a separate worktree at `885f7f05c77562e02b9b1feed8072a0bb2b1abb6`. No personal saves were used. The existing graphics prototype worktree and other development branches were left untouched.

The only tracked changes prepared from this QA session are this report, a local CI workflow correction, and its regression test. No game code, save data, lockfile, main branch, tag, or release was changed. `git diff --check` passed before report creation and passed again after final edits.

## CI #370–#372 and artifact retry defect

- [CI #370](https://github.com/rsvora-bit/Tideland/actions/runs/50347804141) did not demonstrate a CP06 assertion regression. After a successful build artifact upload on attempt 1, a rerun of failed jobs on attempt 2 tried to download an artifact named with attempt 2. GitHub retained the producer artifact with attempt 1 in its immutable name, so the consumer failed before the QA assertions ran. The quick CI, Tech Tree and other completed checks passed in the observed attempt. Consumers using the build artifact were vulnerable to the same naming defect.
- [CI #371](https://github.com/rsvora-bit/Tideland/actions/runs/50399307283) was incomplete after an overlapping push canceled jobs. CP06 itself passed. Canceled required jobs explain the failed summary and are not failed assertions.
- [CI #372](https://github.com/rsvora-bit/Tideland/actions/runs/50402518078) was a docs-only routed run. Its successful summary does not establish that skipped build or browser QA jobs passed.

The earlier local patch in `cp02-cp06-validation` addressed only a CP06 consumer. A generalized, still-local correction is prepared here. Build jobs expose the producing attempt as a job output. Every production and QA artifact consumer names the immutable artifact with that producer output. This keeps the producer's attempt identity when only failed jobs are rerun and keeps full reruns aligned with the new producer attempt. `tests/unit/ci/ci-artifact-retry.test.ts` checks that all download consumers reference the correct producer and that both producer outputs exist. Targeted result: 2/2 passed. No workflow run was launched because this isolated worktree was not pushed.

## CP02 browser interaction QA

Headed Chrome used the actual NVIDIA RTX 5060 through ANGLE / Direct3D 11. Renderer string: `ANGLE (NVIDIA, NVIDIA GeForce RTX 5060 (0x00002D05) Direct3D11 vs_5_0 ps_5_0, D3D11)`. Browser test artifacts are in the ignored `test-results/cp02-cp03-final-validation/` directory.

The focused Settings and movement check passed 10/10 with no page or console errors. Settings opened from the main menu and pause menu, and Escape returned to the originating screen in both cases. Sprint decreased stamina from 100 through the depletion phase to 5.68, then recovery lockout was observed at 8.03. Speed changed from 6.58 m/s while sprinting to 4.99 m/s during the lockout. Stamina recovered to 21.65 after 700 ms of observation. Crouch eye height measured 5.545 m and standing eye height 5.975 m.

Rapier clearance checks instantiated isolated stair and pitched-roof fixtures in the live browser using the game's PhysicsWorld module. Both prevented standing while the crouched player capsule overlapped the obstruction and allowed standing after fixture removal. These are real Rapier collision checks in the browser, but they are synthetic fixtures. The game does not currently expose placeable stairs, and its existing roof piece is horizontal. This does not constitute a hands-on test under authored stair and sloped-roof build pieces.

CP03 integration QA passed 12/12. Crouch, stand, sprint, jump, Alt free-look state and camera return, gather contact / impact callbacks, hotbar slot switching, Escape pause/resume and overlay persistence all behaved as expected. Alt state and return were checked, but mouse-look movement while pointer-locked was not automated because Chrome denied pointer lock to the harness document. This remains a manual interaction gap. No application errors were recorded.

## CP02 A/B active gameplay performance

Baseline is `885f7f05c77562e02b9b1feed8072a0bb2b1abb6`, the remote CP02 state before CP03 integration. Candidate is `59f82afd5e214a4f6e03082307167f207f005f58`. Runs used an isolated new survival world, seed 731942, 1920×1080, DPR 1, High preset, identical shadow, foliage, water, post-processing, texture and model settings, day / clear weather, spawn orientation and fixed walk / sprint / diagonal camera route. VSync setting was false and Chrome was launched with `--disable-frame-rate-limit --disable-gpu-vsync`. The monitor remained 165 Hz. The order was one warm-up per build followed by A/B/B/A/A/B measured runs.

| Metric | Baseline A | Candidate B | Difference / note |
|---|---:|---:|---|
| Mean page RAF throughput | 242.80 callbacks/s | 252.06 callbacks/s | Candidate mean is biased by B-2 outlier |
| Median run RAF throughput | 242.26 callbacks/s | 238.02 callbacks/s | -1.75% by median |
| Mean p95 RAF interval | 5.03 ms | 5.10 ms | +0.07 ms |
| Mean p99 RAF interval | 7.97 ms | 8.10 ms | +0.13 ms |
| Mean 1% low derived from RAF intervals | 108.90 | 108.80 | -0.09% |
| GPU query p50, average of run p50s | 3.410 ms | 3.504 ms | +2.75% |
| GPU query p95, average of run p95s | 4.233 ms | 4.400 ms | +3.95% |

Per-run figures are retained here to make the spread visible. RAF values are callback-derived. GPU values are WebGL timer-query milliseconds.

| Run | RAF callbacks/s | p95 / p99 interval (ms) | RAF-derived 1% low | GPU query p50 / p95 (ms) | Draws / triangles |
|---|---:|---:|---:|---:|---:|
| A-1 | 242.26 | 5.00 / 7.60 | 111.64 | 3.398 / 4.395 | 439 / 2,330,429 |
| B-1 | 234.38 | 5.50 / 8.90 | 103.36 | 3.499 / 4.324 | 439 / 2,330,441 |
| B-2 | 283.78 | 4.60 / 7.10 | 117.21 | 3.567 / 4.464 | 416 / 2,357,415 |
| A-2 | 244.34 | 5.00 / 8.40 | 106.98 | 3.407 / 4.194 | 439 / 2,330,429 |
| A-3 | 241.82 | 5.10 / 7.90 | 108.08 | 3.426 / 4.110 | 439 / 2,330,429 |
| B-3 | 238.02 | 5.20 / 8.30 | 105.85 | 3.445 / 4.414 | 439 / 2,330,429 |

The GPU query is `EXT_disjoint_timer_query_webgl2`, 120 samples per measured run, valid state and zero disjoint samples in all six runs. Candidate B-3 dropped one query. B-2 recorded 283.78 RAF callbacks/s and 416 draws versus 439 in all other measured runs, with 2,357,415 triangles versus the usual 2,330,429. This makes the candidate arithmetic mean unrepresentative. Median throughput, p95/p99 intervals and 1% low are close, while GPU query summaries trend a few percent slower. The sample is too small and contains an unexplained B-2 scene/render-state outlier, so it neither proves nor rules out a small GPU regression.

RAF callback intervals are browser scheduling / render-loop timing, not OS-presented frames. The separately sampled WebGL timer measures GPU commands for sampled frames and is not end-to-end frame presentation. PresentMon was not available in PATH or the checked common install locations. No elevated install or UAC was requested. Thus presented FPS and per-process GPU attribution remain unavailable. VSync was disabled in the setting and Chromium flags, but 165 Hz display mode and the callback-based measurement prevent a claim that physical presentation was uncapped. System-wide `nvidia-smi` during runs reported roughly 52–80% GPU utilization, 1.3–1.65 GiB used and 54–64 °C. These readings can include other processes. Idle before testing was 0% utilization, about 874 MiB and 40.6 °C.

Raw data, including each run's full `rafIntervalsMs` array, exact settings, renderer, telemetry, draw counts, triangles and GPU query summaries, is in `test-results/cp02-cp03-final-validation/performance-raw/`. The earlier first set is preserved at `.../performance/`.

## CP03-b prototype on RTX 5060

The QA-only hand and stone-hatchet prototype attached in the live seeded game and followed equip, swing, contact, impact and recovery states. Contact and impact counters changed from 0 to 1 after gathering `tree-0`. FOV 40, 50 and 75 screenshots were captured. Day and night views were captured. Visual review found the hands and tool readable and affected by night lighting. Remaining visual concern is that the hatchet and forearm occupy a large lower-right area, especially at narrow FOV. This is prototype evidence rather than owner acceptance.

| Measurement | Legacy held item | CP03-b overlay | Difference |
|---|---:|---:|---:|
| Held-item draw calls | 25 | 6 | -19 |
| Held-item triangles | 3,500 | 6,572 | +3,072 |
| Full frame draw calls | 481 | 462 | -19 in this captured frame |
| Full frame triangles | 2,376,913 | 2,379,985 | +3,072 |
| Renderer objects: programs / geometries / textures | 141 / 489 / 69 | 143 / 495 / 70 | +2 / +6 / +1 while attached |
| Overlay rig update average | — | 0.02624 ms over 2,805 updates | Not full-frame CPU time |
| Attach load / shader warm-up | — | 48.9 ms / 109.6 ms | Single observed attach |
| External RAF mean / p95 | 3.790 / 5.0 ms | 3.714 / 4.3 ms | Single short pair, not conclusive |

Three attach/detach cycles returned to stable renderer object counts. Detached state measured 142 programs, 491 geometries and 69 textures. The step from the earlier 141 / 489 / 69 baseline occurred after gameplay gather effects and remained when the overlay was detached, so this probe does not attribute it to a prototype leak. WebGL resource release is inferred from stable renderer counters, not a direct GPU allocation counter. Full-frame draw and triangle counts vary slightly with game effects. No separate CP03-only GPU query A/B was captured. The CP02 gameplay GPU query pair is not an isolated measurement of the viewmodel overlay.

Probe JSON: `test-results/cp02-cp03-final-validation/cp03-probe/probe.json`. Interaction QA JSON: `test-results/cp02-cp03-final-validation/cp02-interaction/report.json`. These and screenshots are ignored local artifacts and are not included in Git. The source worklog references the earlier Mac M5 probe separately.

## Build and automated checks

The runtime reports available at handoff:

- Node.js `v24.24.0`; Node.js 22 was not installed. GitHub CI uses Node 22, so local runtime version differs.
- TypeScript `tsc --noEmit`: passed.
- Full Vitest suite: passed, 855 passed and one existing Windows-inapplicable process-tree test skipped across 106 files. This is the `tests/unit/ci/qa-server.test.ts` Unix process-tree cancellation case, not a changed assertion. One earlier rerun collided with a preview server on fixed port 4189 and failed one server-helper test. After stopping both QA servers, the full rerun passed.
- Production build (`VITE_TIDELAND_QA=0`): passed. Main JS chunk emits the existing Vite advisory for size above 500 kB.
- Production QA-bridge smoke check: passed when served through the local QA server. A direct invocation without a server got connection refused, then the server-backed run passed with no console or page errors.
- QA build (`VITE_TIDELAND_QA=1`): passed and includes the lazy `ViewmodelRig` plus two prototype GLBs.
- Targeted CI retry regression test: 2/2 passed.
- `package-lock.json` remained unchanged. Dependencies were installed from it using npm 10.9.4 via pnpm because native npm was not the selected launcher.

Production build emitted no CP03 GLBs or `ViewmodelRig` chunk. QA build emitted `stone_hatchet_proto` (28.90 kB), `fp_arms_proto` (443.45 kB) and `ViewmodelRig` (6.88 kB). This confirms the build-time QA isolation for the observed outputs.

## Recommendation

**READY WITH WARNINGS for local CP02 / CP03-b technical review.** CP02 interactions and CP03 overlay state transitions passed focused browser checks. Unit tests, typecheck, production build and QA build passed. At the time this QA report was assembled, the local CI retry fix had focused regression coverage but had not been exercised by GitHub Actions. Performance is not fully validated: no presented-frame capture, the A/B has an unexplained outlier and the GPU query trend is slightly slower. Authored obstacle clearance and physical mouse free-look remain unverified in a fully manual play session. CP03-b visual acceptance remains with the owner.
