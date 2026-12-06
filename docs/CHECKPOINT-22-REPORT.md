# Checkpoint 22 — Repository & release presentation

**Status: READY (local checkpoint scope).** Prepared on `dev/v0.16.0-interface` from baseline `1b5ea42c89992dfd28da8d52fc050634b3e2a725`. Public GitHub Releases, tags, Pages and repository refs were not modified.

Commit: `57b2151b89869ce72e50e9dad572d5026d489791` (local only; not yet pushed).

## Repository preservation

- Inventory: 2 branches, 15 semantic-version tags, 13 `archive/branch/*` refs and 12 published GitHub Releases. Releases for v0.7.7, v0.7.8 and v0.7.9 are absent and have local drafts only.
- Verified all 15 canonical historical play URLs return HTTP 200; the archive manifest URL also returns HTTP 200. Legacy `RUST---clon` URLs returned 404 and are not used in the prepared metadata.
- Full ref bundle: `/Users/romansvora/Documents/Codex/2026-12-05/p-eb-r-v-voj-projektu-2/outputs/Tideland-archive-refs-2026-12-05.bundle`
- SHA-256: `43f4d41d996ca1e9d75d7e739104b693c0ae3e9dccc892505101785320cdf674`
- `git bundle verify` passed. A separate mirror clone restored all 13 archive refs exactly; `git fsck --full` passed. The manifest at `/Users/romansvora/Documents/Codex/2026-12-05/p-eb-r-v-voj-projektu-2/outputs/Tideland-archive-ref-manifest-2026-12-05.md` records tag object IDs, peeled commits, unique reachable commits and restoration commands.

## Release metadata and screenshots

- Created local review drafts for all 15 versions under `docs/releases/`. They are based on the version-specific changelog, tag/commit metadata and existing GitHub Releases. No Release was created or edited.
- Captured actual deployed builds with Playwright/Chromium at 1920×1080 in isolated browser contexts. All 15 versions have a menu capture. v0.15.0 additionally has gameplay and inventory/crafting captures. The v0.15.0 captures were visually inspected.
- `scripts/capture-historical-screenshots.mjs` verifies the deployed manifest commit against the corresponding local tag before capture and records source, scene, URL, viewport, date, browser and bytes in `website/assets/screenshots/releases/index.json`.
- Result: 17 screenshots, 0 capture issues. Every current capture maps to the exact tag commit. JPEG files are about 60–378 KB each.
- Other in-game scenes were not captured for the older versions during this checkpoint. The menu set is complete; later captures can use the same verified script.

## Files

- `README.md`
- `docs/ROADMAP-WEB.md`
- `docs/CHECKPOINT-22-REPORT.md`
- `docs/OVERNIGHT-PROGRESS.md`
- `docs/releases/*.md`
- `scripts/capture-historical-screenshots.mjs`
- `website/assets/screenshots/releases/*`

## Validation

- `git bundle verify`: PASS.
- Isolated mirror restore, archive-ref equality and `git fsck --full`: PASS.
- Historical Playwright capture: 17 captures, 0 errors.
- Exact source commit checks for screenshot metadata: PASS.
- This documentation/screenshot checkpoint did not modify runtime code; full tests/build are reserved for final validation after CP22–24.

## Follow-up

Proceed to CP23. The archive bundle remains outside the repository. Do not remove remote archive refs without a separate approved action. Local draft text still requires owner review before any publication.
