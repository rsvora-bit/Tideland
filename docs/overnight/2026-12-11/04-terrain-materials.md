# 04 — selected terrain material pilots

Status: PASS locally and pushed. Development Island candidates only; owner review required.

- Started: 2026-12-11 22:41 CET
- Completed: 2026-12-11 22:47 CET
- Starting SHA: `15969ed93537a9b6991b13c8f278bfdf4e49b28c`
- Result SHA: `d5ef58860f45940648bc13d200d1a8016252b00e`

## Work completed

Added the three exact selected Poly Haven IDs `dirt`, `mud_forest`, and `forest_floor` to the same Development Island material cache and Original/Candidate selector as the existing pilots. Candidate mode targets only the existing feathered terrain patch. It does not modify terrain generation, height, collision, ordinary-world materials, save data, or gameplay. The three previews use existing terrain geometry and materials from the same rendering path.

Downloaded only the 1K JPG diffuse, `nor_gl`, and roughness maps from the official Poly Haven API URLs. The provider API byte counts and MD5 values matched; each source image decoded as 1024 × 1024, and source SHA-256 values were computed and recorded. Poly Haven's license page identifies its texture assets as CC0. Source author, provider file-group hash, physical tile width and map URLs are in `src/rendering/approvedSoilFamilySources.json`.

Generated 18 outputs: 512 × 512 Lanczos3 reductions and original 1024 × 1024 maps for each of three channels and three IDs. There was no upscaling. Normal maps were vector-renormalized and stored losslessly; albedo and roughness use WebP quality 92. The output SHA-256, byte count, source hash and processing description are in `public/assets/development-island/materials/approved-soil-family.json`. High/Ultra requests resolve to the actual 1024 px source cap. Physical tiling uses the provider's source width metadata.

## Commands and results

- Source acquisition and provider API verification — PASS, 3 assets / 9 maps, each API MD5 and byte count matched.
- `npm run test:development-material-assets` — PASS, original 18 maps, five rock families / 30 maps, three soil families / 18 maps, and 18 KTX2 maps verified, including output hashes, dimensions and provenance.
- `npx vitest run src/rendering/developmentMaterialVariants.test.ts` — PASS, 9/9 focused cases, including exact URL resolution, 1K cap and physical tile repeat.
- `npm run build` — PASS. TypeScript and production Vite build succeeded. Existing large-main-chunk advisory remains.
- `TIDELAND_ISLAND_QA_SCOPE=material` against production preview, headed Chrome 158, viewport 1920 × 1080, DPR 1 — PASS. WebGL renderer was `ANGLE (Apple, ANGLE Metal Renderer: Apple M5, Unspecified Version)`. All 10 material IDs × four requested quality levels passed, including expected 512/1024 dimensions, selected-map network requests, real terrain patch targeting, renderer upload confirmation, matched camera/FOV/time/weather/preset A/B, and resource release on Original. The run also passed reset/async-stale-request, missing-map fallback, save/settings byte equality, safe exit and no unexpected page/console errors. Capture manifest: 111 screenshots; complete manifest and contact sheet are outside Git at `../../outputs/overnight/2026-12-11/04-terrain-materials/material-qa/` relative to the repository.
- `npm test` — PASS, 71 test files / 662 tests.

Capture build metadata is `15969ed93537-dirty`; the source tree contained the CP31 changes at the time. This evidence matches the implementation later committed in the result SHA; it is not represented as a clean-build commit label.

## Changed files

- Runtime types, shared material profile/scale, Development Island terrain previews and material selector.
- Focused material profile test, browser QA matrix and material-manifest verifier.
- New Poly Haven source provenance registry, reproducible soil conversion script, 18 derived map files and output manifest.
- Asset selection/catalog, Development Island, approved material and v0.17 plan documentation.

## Limits and next step

All three additional sources are 1K, so there is no native 2K candidate; High/Ultra correctly cap at 1024. Screenshot and RAF telemetry are visual/functional evidence only. FPS is animation-frame timing, not GPU timing or whole-world performance; estimated texture allocation is not measured physical VRAM. Owner visual acceptance is pending. No new soil material is enabled in the ordinary generated world. Commit this package, verify/push fast-forward, then proceed to the highest-value independent approved family.
