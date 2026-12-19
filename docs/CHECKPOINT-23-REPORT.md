# Checkpoint 23 — Official Tideland website

**Status: READY (local checkpoint scope).** Built a static site integration at `/Tideland/project/`. The public game root, `/versions/` archive and existing saved-world storage were not changed. The Pages workflow was wired to assemble this site into its future artifact, but no production deployment was run.

## What was implemented

- Created an original responsive dark coastal website in plain HTML, CSS and JavaScript with project-authored typography assets.
- Added Home/Play, About, 15-version History, Development, filtered Roadmap & Ideas, Gallery with version filters and comparable 1920×1080 menu screenshot comparisons, and Performance sections.
- History records are generated from `CHANGELOG.md`, actual semantic-version tags, source commit dates, the saved GitHub Release snapshot and the verified screenshot index. Each version links to its preserved playable archive and exact source commit. The three tags without published Releases are identified as draft-only.
- Development date is derived from the earliest authored commit (2026-06-13). Counts are generated from Git history and screenshot/release records; no work hours are estimated.
- Added anonymous build-time GitHub REST API synchronization for public Releases, tags, latest commit and repository counts. If API access is unavailable, the last saved JSON snapshot remains in place. No frontend secret or API token is used.
- Added the empty benchmark state; it makes no hardware claims and awaits CP24 results.
- Added an assembly script that copies site assets to `site/project/`; the Pages workflow assembles the artifact but remains main-only for deployment. Local preview: `python3 -m http.server 4175 --bind 127.0.0.1 --directory site` then open `http://127.0.0.1:4175/project/`.

## Validation

- `node scripts/sync-project-site-github.mjs`: PASS; snapshot refreshed from public GitHub API (12 Releases, 28 tags; repository reported 0 stars, 0 forks and 0 open issues at capture time).
- `node scripts/assemble-project-site.mjs site` under Node 22: PASS; assembled all 15 versions, 15 semantic tags and 965 reachable commits under `site/project/`.
- `node scripts/qa/website/project-site-qa.mjs` under Node 22 / Playwright Chromium: PASS on desktop (1440×1000) and mobile (390×844). 15 version entries, 17 historical images and roadmap loaded; 15 Play links resolved; status and version filters, preview dialog, two-build screenshot comparison and mobile navigation worked; images and links were valid; empty performance state rendered; localStorage was unchanged; no browser console/page errors.
- Real browser screenshots: `website/assets/screenshots/site/project-site-desktop-20261205-224827770.jpg` and `project-site-mobile-20261205-224827770.jpg`. Capture conditions and QA observations are in `website/assets/screenshots/site/manifest-20261205-224827770.json`.
- No production Pages deployment or player-save interaction was performed.

## Changed files

- `.github/workflows/tideland-pages.yml`
- `website/index.html`, `website/css/style.css`, `website/js/main.js`
- `website/data/*.json`, `website/assets/fonts/*`
- `website/assets/screenshots/site/*`
- `scripts/sync-project-site-github.mjs`, `scripts/build-project-site.mjs`, `scripts/assemble-project-site.mjs`, `scripts/qa/website/project-site-qa.mjs`
- `docs/WEBSITE.md`, `docs/CHECKPOINT-23-REPORT.md`, `docs/CHECKPOINT-22-REPORT.md`, `docs/ROADMAP-WEB.md`, `docs/OVERNIGHT-PROGRESS.md`, `README.md`

## Known limits and next steps

The page is not publicly deployed. Historical gallery coverage currently has menu scenes for all 15 releases plus gameplay and inventory/crafting for v0.15.0. Benchmark section has no hardware results yet. Review both local and generated metadata before any future public deployment.
