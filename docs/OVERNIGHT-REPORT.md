# Tideland — overnight report, Checkpoints 22–24

Session: 5–6 December 2026 (Europe/Prague)

Repository: `rsvora-bit/Tideland`

Branch: `dev/v0.16.0-interface`

Starting SHA: `1b5ea42c89992dfd28da8d52fc050634b3e2a725`

CI #183 on the starting SHA: 5/5 jobs passed.

## Checkpoint readiness

| Checkpoint | Status | Result |
| --- | --- | --- |
| CP22 — repository and release presentation | **READY** | Full archive-ref backup verified; local release drafts and real tag-matched captures prepared; README refreshed. No public tags or Releases changed. |
| CP23 — official project website | **READY** | Static website integrated under `/Tideland/project/`, previewed and checked at desktop and mobile sizes. No production Pages deployment. |
| CP24 — benchmark system | **READY** | Five-scene benchmark, F3 timing telemetry, safe cancellation/state restore, local history and JSON exchange implemented and validated. No hardware results claimed. |
| Final pushed-SHA CI | **WAITING** | Will run after the regular push; its result must be evaluated against the exact pushed commit. |

Public-release readiness is separate: **NOT READY / owner review pending**. No public v0.16.0, release metadata, tags or Pages deployment were made. Public Releases, `main`, historical refs and player saves were left untouched.

## Commits

- CP22: `57b2151b89869ce72e50e9dad572d5026d489791` — `docs: prepare historical release presentation`
- CP23: `136c16056eadf873f85ca19310b327044a8a2de6` — `feat: add static Tideland project website`
- CP24: `10c98e2288b20694d1cc9741080ef33db77bb757` — `feat: add Tideland cinematic benchmark`
- A separate final-documentation commit records this report and the final handoff.
- CP22, CP23, CP24 and the final handoff are local commits to be sent together with one normal push. No force push.
- Final Actions run: [branch Actions view](https://github.com/rsvora-bit/Tideland/actions?query=branch%3Adev%2Fv0.16.0-interface). The exact run for the pushed SHA is to be linked in the completion message after it appears.

## Validation results

- Node.js `v22.23.5`, architecture `arm64`; dependency installation was native to macOS. A clean `npm ci` passed and reported 0 vulnerabilities across 59 installed packages. The first attempt encountered macOS `EPERM` on an old dependency artifact; that old local `node_modules` directory was preserved outside the checkout and clean installation succeeded.
- `npm test`: **620/620 tests, 65/65 files**, one worker. This was run separately from browser QA; no timeout failures.
- `npm run build`: **PASS**. Vite prints a large-main-chunk advisory: about 3.58 MB JavaScript before gzip and 1.23 MB gzip.
- `node scripts/verify-release-metadata.mjs`: **PASS**, public source `0.15.0 / EA-15.0 / 2026-12-05`.
- `npm audit`: **0 vulnerabilities**. `npm audit --omit=dev`: **0 vulnerabilities**.
- `npx vitest run tests/unit/gameplay/benchmark.test.ts`: **4/4 passed**.
- `npm run test:benchmark`: **PASS**. Playwright Chromium with SwiftShader completed all five scenes and verified main-menu entry, explicit invalidation on cancellation, save/settings isolation, metrics, local history, JSON export/import and no unexpected browser/page errors. QA-only results are functional checks, not hardware performance evidence.
- `npm run test:tech-tree`: **49/49 passed** across crafting, research, costs, persistence, combat/durability, death and respawn. A fixed 180 ms held-model assertion was replaced with a bounded wait for the real viewmodel state after one run showed the next render could arrive later. No gameplay recipe, cost or economy was changed.
- `npm run test:interface20`: **31/31 passed** at 1280×720 and 1920×1080; no console errors.
- Website assembly: **15 versions, 15 semantic tags, 967 commits** at assembly time. `node scripts/qa/website/project-site-qa.mjs`: **PASS** at 1440×1000 and 390×844; 15 Play links, 17 historical captures, roadmap filtering, gallery preview/comparison, reduced motion, link/image integrity, unchanged browser storage and no console/page errors.
- Archive inventory: **15 semantic tags**, **13 `archive/branch/*` tags**. The all-ref bundle passes `git bundle verify`; its SHA-256 is recorded below. `git fsck --full` reports dangling blobs but no missing/corrupt objects; bundle verification says the history is complete.

## Screenshots

- Benchmark progress UI: [`docs/screenshots/cp24/benchmark-progress.png`](screenshots/cp24/benchmark-progress.png), actual Playwright Chromium capture at 1280×800 during Coastal Morning warm-up. It is not a benchmark result.
- Website desktop: [`website/assets/screenshots/site/project-site-desktop-20261206-003434854.jpg`](../website/assets/screenshots/site/project-site-desktop-20261206-003434854.jpg), 1440×1000.
- Website mobile: [`website/assets/screenshots/site/project-site-mobile-20261206-003434854.jpg`](../website/assets/screenshots/site/project-site-mobile-20261206-003434854.jpg), 390×844.
- Their provenance record is [`website/assets/screenshots/site/manifest-20261206-003434854.json`](../website/assets/screenshots/site/manifest-20261206-003434854.json). CP22 contains the 17 actual historical version captures and provenance.

## Website preview

Local URL: [http://127.0.0.1:4175/project/](http://127.0.0.1:4175/project/)

From the repository root, build and serve it with:

```bash
node scripts/assemble-project-site.mjs site
python3 -m http.server 4175 --bind 127.0.0.1 --directory site
```

The production game root and `/versions/` archive are unchanged. The website contains an explicit empty performance state until representative hardware results exist.

## Benchmark usage and results

Open the main menu with no active saved world and choose **Cinematic Benchmark**. It uses the isolated fixed-seed menu preview (seed `731942`), with five 2-second warm-ups and five 5-second measurement intervals. Cancel/Escape, hiding the tab, losing focus, resizing or WebGL interruption marks the run invalid and restores the preview state. Results stay in the local browser profile; JSON import/export is user initiated.

No real MacBook hardware run was performed. There are **no representative benchmark results**; `website/data/benchmarks.json` remains `NO RESULTS`. SwiftShader was used only to verify that the workflow and result handling function.

## Archive backup

- Bundle: `/Users/romansvora/Documents/Codex/2026-12-05/p-eb-r-v-voj-projektu-2/outputs/Tideland-archive-refs-2026-12-05.bundle`
- SHA-256: `43f4d41d996ca1e9d75d7e739104b693c0ae3e9dccc892505101785320cdf674`
- Manifest and isolated restore instructions: `/Users/romansvora/Documents/Codex/2026-12-05/p-eb-r-v-voj-projektu-2/outputs/Tideland-archive-ref-manifest-2026-12-05.md`
- `git bundle verify` passed; the bundle includes all 33 refs present at CP22 backup time. No archive tag was deleted.

## Remaining GitHub work and known limits

Push the CP22, CP23, CP24 and final report commits together with a normal push to `dev/v0.16.0-interface`; verify the remote SHA and the resulting Actions run. Then stop repository changes and report the exact run URL/status. A pending CI is **WAITING**, never PASS. The only known build advisory is the large application chunk; no audit findings or browser console errors remain. Public release and deployment still require a separate owner review.
