# Graphics Settings 3.0 — material quality and profiles

Implementation specification, 2026-12-07. Source audit: `a6a8ed414fbaadda15d0568bbe4994307a1bd1c6`. Development Island exists; CI #196 validation is separate. This specification is not implemented. Owner requested actual preset-dependent texture resolution and allowed graphics settings redesign as needed.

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
| Material texture maximum edge (proposed) | 512 | 1024 | 2048 | 4096 conditional |
| Anisotropic filtering requested (proposed) | 2 | 4 | 8 | 16 |
| Model detail (proposed control) | Low | Medium | High | Ultra |

These are caps, not required source sizes. Do not upscale existing maps. For first rock/soil pilot use 512/1024/2048 variants only; Ultra selects the highest approved available variant (initially <=2048). A 4096 variant requires explicit evidence and memory/transfer budget. Clamp filtering and size to real renderer capabilities. Existing foliage, water, weather and shadows controls remain independent. Manual changes set Custom without hiding last preset; reselect preset restores mapped values. Group Display, Materials & Models, World & Vegetation, Lighting & Effects. Display actual effective texture sizes/filtering when hardware or asset caps apply. Do not label render scale as texture resolution.

## Implementation stages

1. Shared pure graphics policy module; add textureQuality and textureFiltering, then modelQuality in separately testable step. Normalize older settings using last saved global quality for missing fields, preserve explicitly saved existing options. Same settings key, no game-save schema change. Unit tests for migration, invalid values, preset/custom transitions and capability clamps.
2. Material manifest and variant resolver. Stable provider asset ID, source hash, color/normal/roughness/AO channels, sizes, relative URLs, scale, license and fallback. Pick largest available approved variant not exceeding policy and GPU cap (or explicitly safe smaller fallback). No external candidate import until owner selection. Use synthetic/project-authored test maps to prove downsampling/resolution selection; do not pretend they are approved external variants.
3. Build-time channel-aware variants, preserve aspect ratio and normal orientation. Albedo sRGB; linear scalar maps; renormalize filtered tangent-space normals (OpenGL +Y); preserve alpha coverage for foliage. Generate mipmaps correctly; use only required channels; do not introduce displacement geometry or physics changes. Keep masters outside shipped runtime where practical. Consider compressed KTX2 only after separate browser compatibility and loader validation; no forced compression migration.
4. Shared texture ownership/cache keyed by asset/map/variant (and sampler policy if needed), reference-count or equivalent explicit lifecycle. Load selected variant directly, not full resolution followed by downsample on Low. Await candidate readiness, atomically bind all material maps, retain original fallback on failure, ignore stale async requests, release obsolete textures once no consumers remain. Dispose on teardown, reset and failed load. No permanent simultaneous residency of every quality level; document transient peak.
5. Apply same shared registry/factories to Development Island and normal-world consumers. Preserve shader uniforms, repeat, anisotropy, material group, vertex colors, LODs, collider/resource identity and old world paths. Do not change settings persistence during testing. Add A/B profile API, show only real available variants; no fake candidate.
6. Independent model quality: audit tree/rock/prop LOD mappings before decoupling; no collider changes. Keep density/distance independent. Do not silently turn up model detail when user changes texture quality.

## Performance budgeting

Illustrative RGBA8 full mip-chain estimate per 3-map material set (albedo/normal/roughness all assumed 4 bytes/pixel, not measured VRAM): 512 ~4 MiB; 1024 ~16 MiB; 2048 ~64 MiB; 4096 ~256 MiB. Compression/packing/formats change actual cost. Count unique textures, not meshes or material references; renderer.info.memory.textures is count, not bytes. Record estimates, actual decoded dimensions, network transferred bytes, load timings and resource counts; do not claim real VRAM measurement without a suitable instrument. Limit unique high-resolution sets; start small. Use matched full-world gameplay on RTX 5060 and optionally Mac, not island FPS as production evidence.

## Acceptance and CI

- Before runtime implementation, confirm #196 result and inspect errors if any; keep owner visual review of island separate.
- Add focused Development Island browser QA to CI (use installed Chromium, software renderer as functional evidence). Assert actual positions/heading rather than only non-null player position; exercise safe exit button, failed launch, normal save/settings isolation, reload and reset. Do not start a new heavyweight archive suite just for docs.
- Test old settings migration, four presets, manual override, real selected texture dimensions and filters, no full-resolution asset request on Low, fallback, cancellation, repeated switching and no growing resource count, normal game + island same material path, save/settings isolation, language and responsive UI.
- Capture matched actual images at Low/Medium/High/Ultra with same camera, weather, time and render scale for texture-only comparison; also test real preset differences separately.
- Unit/build and targeted browser QA; no weakened existing checks. Before release, full world/save/interface/Tech Tree and archive gates plus owner acceptance. Current graphics settings are not automatically replaced until verified.
- First implementation work package: texture policy + settings migration + real test material variant switching and automated island QA. Keep model-detail extraction and visual redesign scoped to follow-up as needed. No external downloads without exact approved ID; no main/tag/Pages edits.

## Open decisions

Proposed caps and filtering defaults need measured review, not owner approval of specific assets. Exact image packing, variant sizes and texture budgets depend on pilot maps and hardware. No production performance improvement claimed yet.
