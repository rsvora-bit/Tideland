# Local project website

The static source lives under `website/`. The Pages build assembles it into `site/project/`, keeping the current game at `/` and historical builds at `/versions/` intact.

## Preview

From the repository root, with Node.js 22 installed:

```bash
node scripts/sync-project-site-github.mjs
node scripts/assemble-project-site.mjs site
python3 -m http.server 4175 --bind 127.0.0.1 --directory site
```

Open <http://127.0.0.1:4175/project/>. If GitHub cannot be reached during synchronization, the saved `website/data/github-snapshot.json` is retained and the site remains usable from its local data.

## QA

With the repository's Playwright Chromium installed and the local preview server running:

```bash
node scripts/qa/website/project-site-qa.mjs
```

The browser QA checks desktop and mobile layouts, release and roadmap data, filters, gallery preview/comparison, images and links, the benchmark empty state, browser errors and local-storage isolation. It captures two actual screenshots under `website/assets/screenshots/site/`.

`website/data/versions.json` is regenerated from the changelog, semantic tags, saved GitHub API snapshot and screenshot provenance metadata when building the site. `development.json` receives git-derived dates and counts. Keep tokens out of these public data files; the sync uses unauthenticated public API requests.
