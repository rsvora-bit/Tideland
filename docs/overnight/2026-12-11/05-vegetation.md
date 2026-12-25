# 05 — Vegetation: fern_02 pilot

Status: PASS for model loading/LOD/isolation locally; REVIEW REQUIRED for visual placement and owner review. This is a Development Island candidate only.

- Started: 2026-12-12 08:27 CET
- Completed: 2026-12-12 08:35 CET
- Starting SHA: `d5ef58860f45940648bc13d200d1a8016252b00e`
- Result SHA: `d4c23e7f116fe75e3e06ec2688f97d1881199d23`

## Work completed

Added the exact owner-selected Poly Haven `fern_02` source, licensed CC0, as an isolated foliage candidate beside the procedural Original sample in the Development Island forest zone. No other external asset was selected. Source GLTF, binary, diffuse, OpenGL normal, packed ARM and alpha maps were verified against Poly Haven's source manifest. The opaque diffuse JPEG was combined with the official alpha PNG into a 1024 × 1024 RGBA image so GLTF alpha-mask leaves remain cut out. No image was upscaled.

The offline generator adds source-derived tangents and deterministic meshoptimizer LODs, preserves source UVs and PBR maps, writes a local SHA-256 manifest, and now points the GLTF at its generated binary filename. The latter was found by a real browser load: the first preview failed with an invalid typed-array length because the buffer URI still named the source file. The regenerated asset passed actual GLTFLoader use in Chrome.

Four candidate LODs are 6,232 / 3,116 / 2,274 / 1,242 triangles per fern. Three matched instances are shown on the island (18,696 / 9,348 / 6,822 / 3,726 aggregate candidate triangles). Camera distance selects LOD0 under 12 m, LOD1 under 24 m, LOD2 under 38 m, and LOD3 beyond. Procedural Original remains the initial/default and is restored by the UI. Candidate preserves the official cutout, normal map, existing wind response and weather wetness response. This is a visual test fixture, not a whole-world vegetation replacement; existing tree IDs, gathering, colliders and ordinary-world generation are unchanged.

## Commands and results

- `node scripts/prepare-fern-02-lods.mjs` — PASS after correcting output buffer URI; all generated LOD index buffers are valid, max simplification error 0.08.
- `npm run verify:fern-02` — PASS: provenance/output hashes, dimensions, GLTF buffers, tangents/UV/normals, 4 LOD triangle totals and RGBA alpha verified.
- Headed production preview browser QA, scope `vegetation`, Chrome 158, 1920 × 1080, DPR 1 — PASS. Actual WebGL renderer: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5, Unspecified Version)`. Candidate loaded, three instances enabled, LOD0–LOD3 selected at fixed distances, Original restored; safe reset/exit and byte-equal localStorage (including ordinary save/settings) passed. No unexpected browser console/page errors. Pointer Lock acquisition was not supported in this local Playwright-hosted window (`WrongDocumentError`); the QA explicitly skips only that host-specific portion, without using it as GPU evidence.
- Captures and contact sheet: `../../outputs/overnight/2026-12-11/05-vegetation/material-qa/` relative to the repository. The folder contains matched forest-zone candidate and LOD0–LOD3 screenshots plus QA manifests.
- `npm run build` — PASS. Existing large main-chunk advisory remains.
- `npm test` — PASS, 71 test files / 662 tests.

## Changed files

- `src/rendering/approvedFern02Sources.json` — exact selected source URLs, provider IDs, source hashes and dimensions.
- `scripts/prepare-fern-02-lods.mjs`, `scripts/verify-fern-02-assets.mjs` — reproducible conversion and integrity checks.
- `public/assets/development-island/vegetation/fern-02/` — candidate GLTF, binary, official-derived PBR maps, alpha-combined albedo and output manifest.
- `src/rendering/environment.ts`, `src/app/GameApp.ts` — island-only model loading, three matched samples, Original/Candidate and distance LOD.
- `src/core/types.ts`, `src/ui/UI.ts`, `src/ui/i18n.ts` — bilingual vegetation control and localized status.
- `scripts/qa/rendering/development-island-qa.mjs`, `package.json` — focused browser scope and npm commands.

## Limits and next step

This pilot covers one approved fern model and three instances; it does not prove forest-scale batching, culling, wind quality, or whole-game performance. The source GLTF carries the packed ARM image as a metallic/roughness texture; AO is not separately declared in its material. Do not treat this pilot as Roman's visual approval.

## Follow-up — Development Island forest placement

The diagnostic above identified that the original fixture coordinates placed the forest selector at the submerged east shelf. A second summit location was dry but classified `SNOW / ALPINE`, so it was rejected. The final v2 fixture moves the sample to `(20, 30)`, confirms the runtime biome is `TEMPERATE FOREST`, and positions the camera at `(20, 14)` looking toward `(20, 37)`. This changes only the Development Island layout and its map marker; the island seed, terrain generation algorithm and all ordinary worlds are unchanged. The fixture version and camera route version are now 2.

- Follow-up commit: `db00689eb93a3dcf1ac1a43d62ece2d57b0921ad`.
- `npx vitest run tests/unit/world/developmentIsland.test.ts` — PASS, 6/6.
- `npm test` — PASS, 71 files / 663 tests.
- `npm run build` — PASS; existing main-chunk size advisory remains.
- Clean production build `test:development-vegetation` on Apple M5 / Chrome — PASS. Forest teleport probe confirmed dry `TEMPERATE FOREST`; candidate model loaded, LOD0–LOD3 selection passed, Original restored, save/settings isolation, reset, safe exit and no unexpected browser errors passed. The host still rejects Pointer Lock (`WrongDocumentError`), so the existing optional local QA skips physical lock acquisition; trusted F3/click checks run.
- Clean-build screenshots and manifest: `../../outputs/overnight/2026-12-11/05-vegetation/material-qa/clean-51ea968/` (production build fingerprint `51ea968687e3`, source code includes `db00689`). They include matched fixed-camera Original/Candidate samples, a labeled contact sheet and an exact camera/device manifest. The samples are on dry temperate terrain, but surrounding tree/grass meshes visually overlap the small fern fixture; Roman's visual acceptance remains pending. Earlier full LOD-distance QA captures remain under `clean-db00689/`.

This does not validate wind animation at forest scale, broad alpha quality, or ordinary-world rollout. Keep fern_02 isolated until owner review and further forest-scale visual QA.
