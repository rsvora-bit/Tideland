# Local historical release drafts

These 16 source-backed files cover semantic tags from v0.7.7 through v0.16.0. The historical set ends at v0.16.0; see [GitHub Releases](https://github.com/rsvora-bit/Tideland/releases/latest) for current publication status. Historical documentation drafts do not alter published GitHub Releases. The three earliest tags (v0.7.7, v0.7.8 and v0.7.9) do not currently have a GitHub Release object; their files are drafts for possible future review.

Each version includes its source commit and tag, publication/commit date where available, verified canonical play URL, source link, summary, highlights, fixes and known limitations drawn from the historical changelog or existing Release. Screenshots are actual captures of the deployed historical build, recorded with the matching tag commit in `website/assets/screenshots/releases/index.json`.

## Versions

- [v0.7.7](v0.7.7.md) · [v0.7.8](v0.7.8.md) · [v0.7.9](v0.7.9.md)
- [v0.8.0](v0.8.0.md) · [v0.9.0](v0.9.0.md) · [v0.9.1](v0.9.1.md) · [v0.9.2](v0.9.2.md) · [v0.9.3](v0.9.3.md)
- [v0.10.0](v0.10.0.md) · [v0.11.0](v0.11.0.md) · [v0.12.0](v0.12.0.md) · [v0.13.0](v0.13.0.md)
- [v0.14.0](v0.14.0.md) · [v0.14.1](v0.14.1.md) · [v0.15.0](v0.15.0.md) · [v0.16.0](v0.16.0.md)

## v0.17.0 and later

- [v0.17.0 — World Overhaul](v0.17.0.md): published (`f1f2e4ea0bfdaebe1b18a6ddc2b148a9d3f02afe`, [PR #24](https://github.com/rsvora-bit/Tideland/pull/24)).
- [v0.18.0 — Living World](v0.18.0.md): published (`fc9b003e4ceab996e33f5c509e1cdb6036b8a124`, 2026-12-17). The file is the note written before publication.
- [v0.19.0 — Player Experience](v0.19.0.md): previous release. The commit is the one of the tag `v0.19.0`; see the [release checklist](v0.19.0-CHECKLIST.md).

- [v0.20.0 — World & Survival Overhaul](v0.20.0.md): release notes and validation evidence.

- [v0.21.0 — Survival 2](v0.21.0.md): published 2026-12-29. See the [release record](../v0.21/RELEASE-CHECKLIST.md).
- [v0.22.0 — Outpost & Fauna 2.0](v0.22.0.md): not published, notes of the candidate.

## Screenshot provenance

The repeatable capture command is `node scripts/capture-historical-screenshots.mjs`. It verifies each deployed archive-manifest commit against the local immutable tag before opening the historical build in Playwright. Captures use isolated browser contexts and a 1920×1080 viewport. See `website/assets/screenshots/releases/index.json` for each captured scene, URL, source commit, browser and file size. The current set has a menu capture for every version and additional gameplay and inventory/crafting captures for v0.15.0.
