# Overnight development progress

Session date: 2026-12-05–06 (Europe/Prague)
Repository: `rsvora-bit/Tideland`
Branch: `dev/v0.16.0-interface`
Starting SHA: `1b5ea42c89992dfd28da8d52fc050634b3e2a725`

## Baseline and guardrails

- Working tree was clean at the starting SHA; origin points to `https://github.com/rsvora-bit/Tideland.git`.
- CI #183 for the starting SHA completed with 5/5 successful jobs: validate, interface browser QA, both save/browser QA jobs and archive build/compatibility QA.
- `AGENTS.md`, `README.md`, `docs/ROADMAP-WEB.md`, the release-preservation, branch-audit, design and Checkpoint 21 documents were reviewed.
- Existing public state is unchanged: no main, tag, Release, Pages deployment or player-save mutation is authorized in this session.

## Checkpoint 22 — completed locally (`57b2151b89869ce72e50e9dad572d5026d489791`)

### Repository preservation

- Inventory confirmed two active remote branches, 15 semantic-version tags, 13 `archive/branch/*` tags and 12 published GitHub Releases. Releases v0.7.7, v0.7.8 and v0.7.9 do not exist yet.
- Created the full-ref bundle at `outputs/Tideland-archive-refs-2026-12-05.bundle`, outside the repository. `git bundle verify` passed; an isolated mirror restore reproduced all 13 archive refs, and `git fsck --full` passed.
- Bundle SHA-256: `43f4d41d996ca1e9d75d7e739104b693c0ae3e9dccc892505101785320cdf674`.
- The companion manifest in `outputs/` records every original ref name, ref object SHA/type, peeled commit SHA, commits uniquely reachable from that snapshot, and tested restore commands.
- No remote refs were changed or deleted.

## Checkpoint 23 — completed locally (`136c16056eadf873f85ca19310b327044a8a2de6`)

Static website, offline snapshot integration, preview and desktop/mobile QA are complete. Production was not deployed.

## Checkpoint 24 — completed locally; final push validation pending

Extend existing telemetry, add five fixed benchmark scenes, safe cancellation/state restore, transparent measurements, local history and JSON exchange. Do not present SwiftShader functional QA as hardware performance data.

## Final validation and push

CP22–24 outcomes are recorded in `docs/OVERNIGHT-REPORT.md`; Checkpoint 25 is recorded in `docs/CHECKPOINT-25-REPORT.md`. All work remains local. The owner requested no push during Checkpoint 25; wait for technical-lead review and coordinate a later CI run on the reviewed final SHA.

### CP22 status update

- Completed and independently checked the full-ref bundle and isolated restore: 13/13 archive refs identical; `git fsck --full` clean. Bundle and SHA-256 are recorded above and in the output manifest.
- Prepared 15 local historical Release drafts, including three missing Release drafts, using the corresponding changelog and existing Release records. They are not published.
- Captured 17 real screenshots: a 1920×1080 menu for each of the 15 exact tag builds, plus v0.15.0 gameplay and inventory/crafting. The script verified manifest commits against local tags; zero capture issues. Selected v0.15.0 screens were visually inspected.
- Replaced the README with a source-backed project landing page, actual gameplay/menu captures, public play/archive links, technology, current development status, install instructions and documentation links.
- CP22 report: `docs/CHECKPOINT-22-REPORT.md`. No production game code was changed. Focused metadata integrity and script syntax checks passed. CP22 commit: `57b2151b89869ce72e50e9dad572d5026d489791`.

## Checkpoint 23 — completed locally

- Implemented the static official project site under `website/` and added Pages artifact assembly to the existing main-only deployment workflow. The new path is `/project/`; production was not deployed and the game root/`/versions/` build path was not changed.
- Added source-based generation from changelog, exact semantic tags/commits, Release snapshots and screenshot provenance. Public GitHub API synchronization refreshed a token-free local JSON snapshot (12 Releases, 28 tags, 0 stars/forks/open issues at the sync time); the sync keeps the saved snapshot when GitHub is unavailable.
- Added History (15 versions), Roadmap status filter, Gallery filtering/preview and matched-scene comparison, development data derived from the repository’s earliest authored commit (2026-06-13) and git counts, plus an honest no-benchmark-results state.
- Preview: `http://127.0.0.1:4175/project/` using `python3 -m http.server 4175 --bind 127.0.0.1 --directory site` after assembly.
- Node 22 static assembly passed. Desktop 1440×1000 and mobile 390×844 Playwright QA passed: 15 versions, 17 historical captures, roadmap, filters, preview/comparison, working mobile navigation, image/link integrity, keyboard skip link, reduced-motion behavior, empty benchmark view, no localStorage change and zero console/page errors.
- Actual site screenshots and conditions are recorded at `website/assets/screenshots/site/`; production remains untouched. CP23 commit: `136c16056eadf873f85ca19310b327044a8a2de6`.

## Checkpoint 24 — completed locally

- Added rolling F3 frame telemetry without GPU-time claims, plus the 5-scene fixed-seed Cinematic Benchmark, result metrics, compatibility-filtered local history, JSON import/export, cancellation and preview state restoration. Player saves and settings are not written by the benchmark; no result is uploaded.
- `npm ci`: PASS under Node 22. First attempt hit macOS `EPERM` while npm removed an old dependency artifact; moved the original native dependency directory outside the checkout and retried cleanly. The successful install audited 59 packages with 0 vulnerabilities.
- `npm test`: PASS, 620/620 across 65 files, one worker; run separately from browser QA.
- `npm run build`: PASS; Vite reported the existing large-main-chunk advisory (~3.58 MB uncompressed / 1.23 MB gzip).
- `node scripts/verify-release-metadata.mjs`: PASS for `0.15.0 / EA-15.0`. It initially exposed the README rewrite missing the source-version marker; the README now states the actual current public source version/build.
- `npm audit` and `npm audit --omit=dev`: PASS, 0 vulnerabilities.
- `npx vitest run tests/unit/gameplay/benchmark.test.ts`: PASS, 4/4. The first run exposed an incorrect expected ring-buffer sequence in the new test fixture; corrected the expectation to the actual chronological intervals.
- `npm run test:benchmark`: PASS with Playwright's installed Chromium and SwiftShader. Verified five scenes, cancellation, save/settings isolation, metrics/history, JSON import/export and no page/console errors. An earlier system-Chrome headless attempt stalled in its WebGL service; the QA script now uses the installed Playwright browser by default.
- `npm run test:tech-tree`: PASS, 49/49 assertions on the complete crafting, research, save/reload, combat, durability, death and respawn route. Initial run exposed a fixed 180 ms held-viewmodel check; isolated reproduction showed the model appears after the next render. Replaced that fixed pause with a bounded wait for the real model state; full scenario then passed. No recipe, cost or game-economy changes.
- `npm run test:interface20`: PASS, 31/31 assertions at 1280×720 and 1920×1080 with no console errors.
- `node scripts/assemble-project-site.mjs site`: PASS, 15 versions and 15 semantic tags. `node scripts/qa/website/project-site-qa.mjs`: PASS on 1440×1000 and 390×844; 15 versions, 17 real screenshots and roadmap; no console/page errors. New browser screenshots and provenance are under `website/assets/screenshots/site/`.
- Actual benchmark progress capture (1280×800) is `docs/screenshots/cp24/benchmark-progress.png`. Hardware benchmark: not performed; software-rendered functional results are not performance evidence. `website/data/benchmarks.json` remains `NO RESULTS`.
- CP24 commit is `10c98e2288b20694d1cc9741080ef33db77bb757`. Final report and handoff are being committed separately; the branch remains local and the remote has not been changed.

## Checkpoint 25 — completed locally; review and CI pending (2026-12-06)

- Cinematic Benchmark 2.0 adds Quick and six-scene Cinematic protocols, seeded at 731942, route version 2.0.1, real-world Catmull–Rom camera routes, per-scene times/weather, overlay and safe state restoration. Website semver generation now accepts future tags; the isolated 16-version simulation resolves v0.16.0 as the latest tag while preserving v0.15.0 as the latest published Release and keeps `/`, `/versions/` and `/project/` assembled.
- Benchmark data correctness/history, cancellation, save/settings isolation, JSON validation and site Performance charts were covered by focused automated QA. Performance web fixture points are marked QA-only and no fake results remain in public data.
- Three final visible-browser Cinematic runs completed all six scenes: 38.8, 46.8 and 47.2 average FPS. A final Quick run completed at 42.6 FPS. Browser reported ANGLE Metal Renderer Apple M5, 2048×1152 canvas, DPR 1.6, High, 1× render scale and VSync ON; measurement is animation-frame timing, refresh-capped or unknown, and hardware-unverified. First-run shader/cache warmup makes the three cinematic values variable. These are local observations, not representative published GPU baselines; no 0.15.0 comparison was made.
- Six actual seeded-world scene captures and a Quick results capture from functional SwiftShader QA are in `docs/screenshots/cp25-verified/`; their manifest identifies the exact source SHA and labels them software-rendered QA. The actual Mac result screen and scene appearances were visually checked in the visible browser but not exported as files. Website empty-state and fixture-QA captures are in `docs/screenshots/cp25-final2/`.
- Final `npm test`: PASS, 623/623 across 65 files. `npm run build`: PASS (existing large-bundle advisory remains). Release metadata PASS for 0.15.0/EA-15.0; both npm audits report zero vulnerabilities. Focused benchmark, Interface (31/31), site performance, desktop/mobile website and 16-version generator QA passed. **Latest CP25 Tech Tree browser replay is unresolved:** the first system-Chrome attempt lost its context; the Playwright Chromium retry passed 11 assertions and then timed out waiting for the saved world to return to `playing` at the save/reload checkpoint. The earlier CP24 49/49 pass is not current-SHA evidence. See the CP25 report.
- The archive Git bundle still verifies and retains its recorded SHA-256. No safe second independent/off-device backup destination was available. No real owner-supplied saves were present for isolated runtime migration QA; no origin saves were accessed or changed.
- Local CP25 code commits: `4d48056c80cf90e97b4cc80bd5898ccee9fc6f59`, `e05b91e8263bd0ab701ae25178354b828d0a9885`, `bec5f3c2c0d3aaf92e58f31af4a57b43bfe61929`. Report/docs commit follows. Nothing was pushed; CI has not run on these CP25 commits. CP25 is **WAITING** on the Tech Tree replay diagnosis; public release is separately **NOT READY**. See `docs/CHECKPOINT-25-REPORT.md`.
