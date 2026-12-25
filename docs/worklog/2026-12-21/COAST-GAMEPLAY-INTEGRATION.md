# Coastal showcase gameplay integration

Base: `161846a` (includes the island map redesign). Claude's `add83c1` was cherry-picked as `2997f57`; the approval in `01c5de0` is recorded here and in the handover. Antigravity's local `c7faefc` was available and cherry-picked as `db21f55`. Its source history was based on an older checkout, so only its intended change was applied.

## Scope

The showcase remains opt-in through the QA/DEV bridge and requires Testing Mode in an ordinary world. It never writes showcase data to saves. Industrial geometry is instanced by kind; container, tank and barrier bounds become temporary yaw-oriented physics colliders. World teardown and toggling remove the colliders and release owned instances, geometry and material references. The collider bounds are conservative, particularly around the tank and barrier gaps.

The optional `CoastShowcaseAssetPack` interface accepts approved GLB URLs, named `group__slot` meshes, explicit world placements and an optional bounds collider. The profile already exposes material families and tint. This provides a QA integration point for future forest and rock packs without changing generation or saves. New packs need art, placement and budget review before use.

The industrial GLB is imported from source so the production Vite stub excludes it and the showcase module. Explicit QA builds include both. Production activation needs a separate owner decision and implementation.

## Evidence

Headed Chrome reported NVIDIA GeForce RTX 5060, ANGLE Direct3D11. Seed 731942, 1280×720. Six original and six candidate images use the same camera viewpoints by day and night. Local evidence is in `T:/Tideland-qa/coast-integration/{original,candidate,gameplay}`.

The final capture reports 136 → 146 draw calls, 1,435,738 → 1,499,918 triangles and 20,490,020 → 30,779,324 bytes of estimated scene material textures. The scene estimate is below 32 MiB for this view. The separately reported showcase cache estimate is 39,147,124 bytes; it measures a different set and includes mixed compressed-payload and decoded estimates. Neither figure is a driver allocation measurement. No FPS or GPU-time claim is made.

## Validation

- Unit suite: 122 files passed, 959 tests passed, one existing skip. The first run exposed a missing canvas mock method in the map idle test after the map redesign; the mock was completed and the full suite passed.
- TypeScript, production build and explicit `VITE_TIDELAND_QA=1` build passed. Production smoke confirmed the QA bridge was absent with no console errors. The production assets contain no coast showcase chunk or industrial GLB; the QA assets contain both.
- Headed Chrome / RTX 5060 QA passed 12 checks: renderer, normal save and reload, showcase activation, assisted resource gathering, collider installation and player blocking, waypoint setting, map close, repeated toggle cleanup, save protection and console errors. Raw results are in `gameplay/qa.json`.
- Save/reload used a newly generated isolated browser profile. A real older player save was not available in the tested environment, so old-save compatibility remains unverified. No save schema, original saves, recipes or world generation were changed.

Reproduce the gameplay check against a local QA/dev server with `CHROME_BIN`, `TIDELAND_QA_REQUIRE_RTX=1` and `TIDELAND_QA_DIR` set, then run `node tools/coast-showcase/coast-qa.mjs`. The capture tool records fixed views and accepts `--views` to reuse them.

## Review risks

Some texture families fall back to WebP. The scene estimate is viewpoint-dependent and does not establish a global memory budget. Loading occurs once when enabled; the small set is culled in instanced batches, without distance streaming. Bounds colliders can prevent passage through visible gaps. Production activation and any finer collision shapes require separate review.
