# Graphics Settings 3.0 — material quality and profiles

Implementation record, 2026-12-07. Source audit: `a6a8ed414fbaadda15d0568bbe4994307a1bd1c6`; implementation is limited to the approved Development Island pilot. The whole-world migration of authored/procedural maps is not part of this first pass.

## Existing contracts

- src/ui/UI.ts exports GRAPHICS_PRESETS with Low/Medium/High/Ultra, render scale .70/.85/1/1, shadow, foliage, water, weather, AO, bloom and motion-blur settings. It already identifies customized presets.
- src/core/types.ts Settings and src/save/storage.ts normalizeSettings preserve independent existing options. There is no texture-quality field. GameApp.applySettings applies renderer and environment settings; sandbox uses non-persistent settings.
- src/world/materials.ts and src/rendering/materials.ts generate current maps, mostly 128–512 px, and attach wetness/wind/shader behavior. Do not globally resize every THREE.Texture: terrain height maps, render targets, shadows, UI/icons and simulation data are outside material texture quality.
- Environment.setQuality currently controls LOD and other features together; rock and tree LOD rules differ. Extract model-quality control carefully; preserve existing preset behavior until intentionally reviewed.
- Existing GLB material groups, shared material maps and disposal ownership need explicit handling. Do not mutate arbitrary GLTF loader textures globally.

## Proposed UI

Retain existing Tideland visual language, Czech/English localization, keyboard focus, responsive settings and saved values. Do not rewrite unrelated settings.

| Control | Low | Medium | High | Ultra |
| --- | --- | --- | --- | --- |
| Global preset render scale (existing) | 0.70 | 0.85 | 1.00 | 1.00 |
| Material texture maximum edge (implemented for pilot variants) | 512 | 1024 | 2048 | 2048 source cap |
| Anisotropic filtering requested | 2 | 4 | 8 | 16 |
| Model detail | Low | Medium | High | Ultra |

These are caps, not required source sizes. Do not upscale existing maps. For first rock/soil pilot use 512/1024/2048 variants only; Ultra selects the highest approved available variant (initially <=2048). A 4096 variant requires explicit evidence and memory/transfer budget. Clamp filtering and size to real renderer capabilities. Existing foliage, water, weather and shadows controls remain independent. Manual changes set Custom without hiding last preset; reselect preset restores mapped values. Group Display, Materials & Models, World & Vegetation, Lighting & Effects. Display actual effective texture sizes/filtering when hardware or asset caps apply. Do not label render scale as texture resolution.

## Implementation stages

1. Implemented independent settings and legacy normalization using the same settings key, without changing save schema. Older settings derive missing material values from their saved global preset; explicit existing settings are preserved.
2. Implemented a provenance manifest and resolver for the two exact owner-approved sources, direct variant URLs, color/data channel profiles, original fallback and renderer ownership.
3. Implemented channel-aware 512/1024/2048 WebP variants; albedo/roughness use quality 92 and normal maps are renormalized before lossless encoding. Three.js generates mipmaps and applies supported anisotropic filtering.
4. Implemented a reference-counted `MaterialVariantCache` for the pilot maps. It loads the selected variant directly, binds candidate maps after successful load, retains the original on failure, ignores stale loads and disposes released textures.
5. Implemented A/B profiles only on Development Island, with matched sample geometry/camera/time/weather and no colliders. Production-world authored/procedural maps remain unchanged and are not yet routed through these profiles.
6. Model quality is a separate setting used for world LOD selection. Existing density and distance controls remain separate; this pilot does not redefine global LOD assets.

## Performance budgeting

Illustrative RGBA8 full mip-chain estimate per 3-map material set (albedo/normal/roughness all assumed 4 bytes/pixel, not measured VRAM): 512 ~4 MiB; 1024 ~16 MiB; 2048 ~64 MiB; 4096 ~256 MiB. Compression/packing/formats change actual cost. Count unique textures, not meshes or material references; renderer.info.memory.textures is count, not bytes. Record estimates, actual decoded dimensions, network transferred bytes, load timings and resource counts; do not claim real VRAM measurement without a suitable instrument. Limit unique high-resolution sets; start small. Use matched full-world gameplay on RTX 5060 and optionally Mac, not island FPS as production evidence.

## Acceptance and CI

- Before runtime implementation, confirm #196 result and inspect errors if any; keep owner visual review of island separate.
- Add focused Development Island browser QA to CI (use installed Chromium, software renderer as functional evidence). Assert actual positions/heading rather than only non-null player position; exercise safe exit button, failed launch, normal save/settings isolation, reload and reset. Do not start a new heavyweight archive suite just for docs.
- Test old settings migration, four presets, manual override, real selected texture dimensions and filters, no full-resolution asset request on Low, fallback, cancellation, repeated switching and no growing resource count, normal game + island same material path, save/settings isolation, language and responsive UI.
- Capture matched actual images at Low/Medium/High/Ultra with same camera, weather, time and render scale for texture-only comparison; also test real preset differences separately.
- Unit/build and targeted browser QA; no weakened existing checks. Before release, full world/save/interface/Tech Tree and archive gates plus owner acceptance. Current graphics settings are not automatically replaced until verified.
- First implementation work package: texture policy + settings migration + real test material variant switching and automated island QA. Keep model-detail extraction and visual redesign scoped to follow-up as needed. No external downloads without exact approved ID; no main/tag/Pages edits.

## First approved pilot implementation

The first implementation adds independent Texture Quality (512/1024/2048 px), Texture Filtering (2×/4×/8×/16×), and Model Quality controls. Presets populate these fields; custom values remain independent of render scale. Legacy settings use the existing `tideland:settings:v1` key and derive missing values from the legacy preset. The owner-approved pilot has no 4096 px source, so Ultra uses 2048 px textures and 16× filtering, clamped to device capability.

Only the Development Island material samples load the two approved external variant families. Existing production world textures are left on their current procedural/authored path; this pilot does not claim that those existing maps become smaller under Low. `DevelopmentTextureCache` requests the selected URL directly, applies channel color spaces/mipmaps/filtering, holds maps while referenced, and disposes them after switching back to Original. See [approved material provenance and manifest](APPROVED-DEVELOPMENT-MATERIALS.md).

The model-quality value is now passed separately from the legacy graphics preset for world LOD selection. Anisotropic filtering applies globally to currently resident compatible Three.js maps. These controls are runtime-only while Testing Mode is active and do not write user settings.

## Local validation record

- `npm test`: 637/637 tests in 69 files passed under Node.js 22 after the focused CP26 regressions.
- `npm run build`: TypeScript and Vite production build passed.
- `node scripts/verify-release-metadata.mjs`: passed for v0.16.0 / EA-16.0.
- `npm run test:development-material-assets`: all 18 variant files matched expected dimensions and manifest hashes.
- `npm audit` and `npm audit --omit=dev`: 0 vulnerabilities each.
- Headed Chrome menu QA passed all four preset mappings and independent material/model controls. The headless SwiftShader attempt timed out before the initial game-menu assertion and is not counted as a pass.
- Headed Development Island QA passed; it verified direct URL selection, actual 512/1024/2048 decoded dimensions, map release/fallback, save/settings isolation, and captured all 16 A/B material views.
- Follow-up cache tests verify Vite `BASE_URL` resolution below `/Tideland/` and `/versions/v0.15.0/`, sharing only when effective anisotropy matches, and applying unchanged filtering to a newly-created scene. Headed browser QA also verified stale-load switching and reset disposal. Ground085 roughness source SHA-256 was corrected in the provenance manifest.
- Device: MacBook Air Apple Silicon; WebGL renderer reports ANGLE Metal / Apple M5, Chrome 158, 1920×1080, DPR 1. This is hardware-rendered browser QA, not an RTX 5060 comparison or full-world performance benchmark. Measured values are RAF intervals only.

## 2026-12-08 rendering extension

See [RENDERING-OVERHAUL.md](RENDERING-OVERHAUL.md) for audited current lighting/shadow/postFX/atmosphere controls and staged improvements. Earlier source audit statements above are historical. The current Settings already has textureQuality/filtering/modelQuality; CP27 now applies both pilot materials to real island surfaces. CI #209 passed. New effect tiers are proposals pending measured runtime benefit; preserve existing defaults and migration until implemented and tested. KTX2 is an offline pilot only.
