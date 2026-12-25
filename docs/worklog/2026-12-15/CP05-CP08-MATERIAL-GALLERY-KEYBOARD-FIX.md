# CP05/CP08 material gallery keyboard regression

## Status

Implemented, committed as `69fb41b0dbeb50ae09264b2eabcb77b61b4444db`, and locally validated on an immutable clean-SHA build. It remains local-only and is not remotely integrated.

## Cause and change

The Development Island's material gallery button was focusable, but the global gameplay input handler called `preventDefault()` for Space before the browser could perform native button activation. Extend the gameplay-input exclusion to buttons, links, role-buttons and editable content. F1, F3, F4 and F10 remain available while those elements have focus.

Material-cache load errors now include the texture URL; a multi-family gallery failure also identifies the candidate material ID. This makes future failed imports actionable without weakening the gallery assertions.

## Validation

- `npx vitest run tests/unit/materials/development-texture-upload.test.ts`: 3/3 tests passed, including URL context and disposal after a partial texture-set failure.
- `VITE_TIDELAND_QA=1 npm run build`: TypeScript and QA production build passed. Vite emitted its existing large-chunk advisory.
- `node --check scripts/qa/rendering/development-island-qa.mjs`: passed.
- `git diff --check`: passed.
- Complete `npm test`: 776/776 tests across 89 files. The first run exposed a regression where URL-decorating compressed texture errors changed the exact KTX2 fallback reason; compression errors now pass through unchanged, while WebP errors retain URL context.
- `npm run test:development-material-assets`: passed (334 variants across 55 selected materials and 18 registered KTX2 variants).
- Ordinary production `npm run build`: passed with the existing Vite chunk advisory. The first bridge smoke invocation lacked a server and failed with connection refused; that invocation is not counted. Re-running `node scripts/check-no-qa-bridge.mjs` as a child of `scripts/qa-server.mjs --mode=static --dir=dist` passed: no QA bridge and no console/page errors.
- Headed Chrome / Apple M5 / ANGLE Metal `--scope=gallery`: passed. The strict QA confirmed native Space activation, all 61 candidate materials loaded and GPU-uploaded, all samples in view, estimated gallery bytes below 350 MiB, 199 created candidate textures released after hiding, reset/exit, save/settings byte equality and no browser/page errors.
- The QA checked that the intentionally aborted WebP route was removed before the same URL was reused. It returned HTTP 200.
- Pointer Lock was skipped because the automated browser host reports `WrongDocumentError`. This is a separate manual gate and is not included in PASS.

## Evidence

Ignored local outputs: `outputs/day-sprint/2026-12-16/cp05-material-gallery-final/`.

Files include `00-main-menu.png`, construction captures, `material-family-review-all-candidates.png`, `contact-sheet.png`, `capture-manifest.json`, and `material-performance.json`. The capture manifest confirms build commit `69fb41b0dbeb50ae09264b2eabcb77b61b4444db`, Chrome 159 with ANGLE Metal on Apple M5, 1920×1080 at DPR 1. The evidence contains no GPU timing records and makes no performance claim.

## Remaining

Manual Pointer Lock verification is still outstanding because the automation host returns `WrongDocumentError`. The local commit also awaits remote integration and its own exact-SHA CI; do not infer acceptance from CI #351, which tested the older remote SHA.
