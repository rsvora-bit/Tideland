# Morning Recovery — 13 December 2026

## Result

- Branch: `dev/v0.17.0-world-overhaul`
- Starting/fetched remote SHA: `a3003b75f674de49c4f22640a557847509ccd1b2`
- Implementation commit: `b98108932511bd930c0f40b27f9fbf0e7578c278` (`Add verified fir tree island candidate`)
- QA was run against a fresh production build of that exact implementation SHA.
- `fir_tree_01` is available only as a reversible Development Island vegetation candidate. No ordinary-world material, geometry, collider, save, or production default was changed.

## Fir tree provenance and asset checks

- Provider: Poly Haven; exact selected ID `fir_tree_01`; license CC0.
- Provider files-list hash: `a8e754a8ad8f34ec4ded95c0b47557aa04a88d5b`.
- Source GLTF SHA-256: `72e49eefb4ed4db6a8ca5e17fb10980f8463dd300d94589ac774cde95ade7709`.
- All 14 provider source files (GLTF descriptor, geometry buffer and 12 1K maps) were checked against provider file sizes/MD5 and recorded SHA-256. The source manifest records the 13 downloadable payload files separately from the GLTF descriptor.
- Four LODs: 449,550 / 247,301 / 126,134 / 65,443 triangles per instance. Geometry payload is 45,508,155 bytes (~43.4 MiB) with lossless meshopt compression. Runtime bundle plus textures is about 52 MB.
- Source and generated manifests: `src/rendering/approvedFirTree01Sources.json` and `public/assets/development-island/vegetation/fir-tree-01/fir-tree-01-manifest.json`.
- SHA-256: source manifest `b1e60f2329b04850a0c1ab140f13b11e30078b0354e6082021117a6670748747`; runtime manifest `70ad6325fca6084f9cf935ddb653b46cf85a72c6296a0260f55a012d6e707aa8`; generated GLTF `1a05d50f97f4522d33b635d656cfb73dc295bd27f340ba8b8e63acb6597c7406`; compressed geometry `95107ed949c4ea6f8eafa94de908b4b10edb2415cc8d8fe66c1484175ade138c`.

## Camera restore diagnosis

Construction-zone teleport places the player 2 m above the terrain. `PlayerController.teleport()` resets vertical velocity and marks the player ungrounded; the normal game loop then advances Rapier and gravity until contact. The previous QA read its return pose immediately after teleport, so falling between that read and the later restore was incorrectly reported as a camera restore failure. The `grounded`-only wait from Dot's `f0d7ede3` was not adopted because it timed out in cloud CI. QA now waits for two consecutive player-view samples whose positional drift is at most 0.001 m, and logs initial/final player pose plus physics grounded state before recording the reference pose. The original strict restore checks remain: position delta < 0.1 m and exact yaw/pitch equality.

On the headed run, physics reported grounded at the first stable sample. Final restoration delta was 0.0001314 m; yaw and pitch were exactly equal.

## Validation

- `npm test`: PASS, 691/691 tests, 75/75 files. The first run exposed a stale manifest expectation for `fir_tree_01`; the selection row was aligned with the verified model evidence and the full suite then passed.
- `npm run build`: PASS on `b98108932511bd930c0f40b27f9fbf0e7578c278`; TypeScript check included. Existing Vite large-chunk advisory (~3.82 MB JS) remains.
- `node scripts/verify-selected-vegetation-lods.mjs fir_tree_01 src/rendering/approvedFirTree01Sources.json`: PASS; provenance, maps, runtime paths and four LOD counts verified.
- `npm run test:development-material-assets`: PASS; 334 selected family variants across 55 materials, 18 registered KTX2 variants.
- `TIDELAND_QA_HEADED=1 TIDELAND_QA_URL=http://127.0.0.1:4210/ TIDELAND_QA_SCREENSHOT_DIR=outputs/day-sprint/2026-12-12/fir-tree-01-b981089 npm run test:development-vegetation`: PASS on Chrome 158 / ANGLE Metal Apple M5, 1920×1080, DPR 1; complete manifest contains 33 captures, including fir Original/Candidate. Save/settings bytes remained identical, manual save was blocked, reset/exit completed, and no browser or page errors occurred.
- Pointer Lock acquisition/release was skipped because this Playwright document returns `WrongDocumentError`; ordinary unlocked input, F3 open/close, panel hit test and no-gameplay-action checks passed. No claim is made that pointer lock itself was validated.
- Screenshots and machine-readable capture manifest: `outputs/day-sprint/2026-12-12/fir-tree-01-b981089/` (local evidence, not committed).
- `git diff --check`: PASS before commit.

## Remaining state

- `pine_tree_01` remains deferred: the selected provider 1K package references a ~949 MB geometry buffer and has no provider LOD extension. It was not downloaded or modified during this recovery.
- Roman's visual acceptance, full combined-world review, RTX 5060 validation, and historical/save release gates remain outstanding.
- The downloaded fir source package remains outside the repository. No original player saves were used or modified.

## Handoff

No changes were made to `main`, `dev/chatgpt-v0.17-stabilization`, tags, Releases, public version, or release metadata. Push the verified commit only after confirming the development branch still points to the recorded starting SHA; stop and report if it moved.
