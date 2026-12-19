# CP02 CI #343 wet-material resolution correction

Date: 2026-12-15 (Europe/Prague)

## Confirmed failure and correction

CI #343 (`9e3893ff5a63828e15ffa4b18c957c1f860b7414`) failed in `scripts/qa/rendering/development-island-qa.mjs` while waiting for the Ground056 wet capture. The candidate had loaded and uploaded all expected maps at 1024×1024, but the assertion required 2048×2048. Ground056 has source-derived 512 and 1024 variants only. The timeout was caused by the QA assumption, not by a missing texture upload.

Wet material capture now uses the highest source-derived resolution declared in the material QA profile. The helper validates the configured value, checks it against runtime profile coverage, and reports the expected value in timeout diagnostics. The existing map-count and uploaded-map assertions are unchanged.

## Validation

- `npx vitest run tests/unit/world/material-qa-coverage.test.ts`: **5/5 PASS**.
- Complete local unit suite on the same fix plus later local-only changes: **762/762 tests across 87/87 files PASS**.
- `npx tsc --noEmit` and production `npm run build`: **PASS**; existing large-main-chunk advisory remains.
- JavaScript syntax and `git diff --check`: **PASS**.
- Headed Development Island material QA on Chrome 158, 1920×1080, `ANGLE (Apple, ANGLE Metal Renderer: Apple M5, Unspecified Version)`: **PASS**, assigned Ground056 profile 1/1, 23 captures, approximately 40 seconds. Ground056 dry and storm states loaded all expected maps at 1024 px; the scenario also exercised approved gallery previews, KTX2 transcode/fallback, cache disposal, reset, save/settings isolation, and safe exit. No unexpected console/page errors or failed requests. Pointer Lock acquisition was skipped because this browser host reports `WrongDocumentError`; that subcheck is not claimed as passed.
- Evidence: `outputs/day-sprint/2026-12-15/cp02-ground056-remote-base-clean/` (local and intentionally not committed).

## Gate

This commit is based directly on the fetched remote CP02 SHA. It contains only the QA resolution correction, its regression test, and this worklog. CP01 passed. CP02's replacement exact-SHA Actions run must pass before later checkpoint commits are integrated. The broader local CP03/CP04 series remains in a separate worktree and is not included here.
