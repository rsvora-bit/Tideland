# 02 — KTX2 pilot

Status: PASS — isolated Development Island pilot only
Started: 2026-12-11 22:05 CET
Completed: 2026-12-11 22:22 CET
Starting SHA: `5e1f022d5c1a8974f1eeea99ab25ffc8c47cc2d4`
Result/source commit: `401876419fb15853c102a6bd16a4617ff2ad50fd`.

## Source and licenses

Only the two explicitly approved IDs were used: Poly Haven `rock_01` (CC0, Rob Tuytel) and ambientCG `Ground085` (CC0). Sources were downloaded from their official provider pages; original map SHA-256 values were checked against `public/assets/development-island/materials/manifest.json` before conversion.

| Asset | Albedo source SHA-256 | OpenGL +Y normal source SHA-256 | Roughness source SHA-256 |
| --- | --- | --- | --- |
| rock_01 | `fe9013368539b5604602e64bfa48bef1a2a4c452fcb6894868fb556d0b14501c` | `70427a2c81f85c0e1ee4a147e273d028c3d0188bad2583f2509d6df9a3d55b89` | `fad2e7353b9af032a36d394d33b23154ec7bce3371f9e9436cf318c5f863d64d` |
| Ground085 | `4affadb6806139f8191c8a4f8f55769c77759be20e784979b5a6efa4bc944452` | `19c76eac638b1e7e802f83a882e84c07a9ba727ca73ac74889d1ee344c4b3b86` | `b5f26a034808796329eb1ee7419d6d267e48a0f960a37409999fea55efbbf075` |

KTX-Software 4.4.2 Darwin arm64 was obtained from the official Khronos release. Package SHA-256: `500bd8f9d63358c3f3a0d83b724c8574436a72c37dc0e4bad90ec1ca38032c3c`. It was extracted to `/tmp/ktx-package-2`; no system security configuration or global installation was changed. UASTC was used for the pilot, with a full mip chain and sRGB only on albedo. RGB OpenGL normal maps remain linear and were not swizzled or flipped. Roughness is a separate linear scalar map. Source maps were filtered to 512/1024/2048 and normal-map mip levels were renormalized; no upscaling was used.

The manifest records hashes, byte size, color space and 10/11/12 mip levels for all 18 output files. Total KTX2 transfer payload for all three resolutions is 36,703,034 bytes. The two 2048 triplets total about 27.9 MB and are larger than the corresponding current WebP triplets (about 23.5 MB); this UASTC pilot does **not** claim network-size savings. At 2048, the M5 browser actually uploaded 16,777,296 bytes of ASTC 4×4 mip payload per material. This is measured compressed texture upload payload, not measured physical VRAM.

## Implementation and tests

- Added the 18 provenance-bound files under `public/assets/development-island/materials/{rock-01,ground-085}/ktx2/` and `src/rendering/developmentKtx2Manifest.json`.
- Extended texture upload telemetry with compressed status, WebGL internal format and actual compressed mip count.
- Extended material QA to exercise all six material/resolution sets, verify actual decoded dimensions and uploads, capture matched WebP/KTX2, and force a missing normal map to verify partial compressed texture disposal and complete atomic WebP fallback.
- Updated the unit assertion for the expanded telemetry shape. The first complete `npm test` run caught an old exact-object assertion (659/660); after updating the expected fields, the full rerun passed **71 files, 660 tests**.
- `npm run build` — PASS (TypeScript + production Vite build). Existing main JS chunk size advisory remains.
- `npm run test:development-material-assets` — PASS, 18/18 WebP and 18/18 KTX2 maps verified, KTX2 headers and full mip indices checked; all 18 transcode-tested by `ktx2check`.
- Headed production-browser `TIDELAND_ISLAND_QA_SCOPE=material` — PASS on Chrome 158, 1920×1080, DPR 1, `ANGLE (Apple, ANGLE Metal Renderer: Apple M5, Unspecified Version)`. All six KTX2 sets transcoded to ASTC 4×4 (`gpuFormat: 37808`) with exact requested dimensions and complete 10/11/12 mips. Missing KTX2 normal produced the expected 404, released partial KTX2 and atomically restored uploaded WebP maps. Material switching/disposal, reset during async load, save/settings byte integrity, and no console/page errors passed.
- CP29 source commit pushed to `dev/v0.17.0-world-overhaul`. Actions for exact SHA are pending/running: [Tideland CI #48878786191](https://github.com/rsvora-bit/Tideland/actions/runs/48878786191) and [CP28 integration geometry and collision #48878786256](https://github.com/rsvora-bit/Tideland/actions/runs/48878786256).
- The visible browser refuses Pointer Lock with `WrongDocumentError`; the established QA explicitly logged/skipped only physical pointer-lock acquire/release checks. Normal trusted F3 actions and actual button hit-testing/click behavior passed. This is a browser harness limitation, not evidence that Pointer Lock passed.

## Evidence

Screenshot/evidence directory outside Git: `../../outputs/overnight/2026-12-11/02-ktx2-pilot/material-qa-commit-candidate/`. It includes matched `21-rock-01-real-512-webp.png` / `22-rock-01-real-512-ktx2.png`, `capture-progress.json`, and A/B screenshots at all four presets. Earlier full CP27 dry/rain and A/B captures are in `../../outputs/overnight/2026-12-11/02-ktx2-pilot/material-qa-all-sets/`.

Source files and downloaded tool package were temporary local inputs under `/tmp/tideland-cp29-source` and `/tmp/KTX-Software-4.4.2-Darwin-arm64.pkg`; the package hash above was retained. No raw source archive or screenshot was added to Git.

## Limits and next step

This remains a reversible Development Island option; WebP remains default/fallback and ordinary worlds are unchanged. Screenshot comparison confirms the renderer path, not owner visual approval. No actual RTX 5060 Windows comparison was performed. Before broad use, compare a smaller ETC1S color/data candidate against UASTC at equal image quality and reduce total shipped transfer payload where quality allows; retain UASTC normals pending the documented normal error results. Next, inspect the exact approved asset register and provenance bundle before beginning the rock-material family stage.
