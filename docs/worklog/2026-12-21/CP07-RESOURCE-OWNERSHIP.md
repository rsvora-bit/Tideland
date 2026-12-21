# CP07 — shared GPU ownership and world lifecycle

Date: 2026-12-21 (Europe/Prague)

## Scope and baseline

- Start SHA: `e4e8702d1a0f6fe8581e65249cc06737107f1250` on `dev/v0.19.0-player-experience`; remote matched before work and the tree was clean.
- No changes to gameplay, save data, world generation, approved art/assets, CI, or release metadata.
- Existing ownership primitives were present (`sharedTextureCache.ts`, `disposeMaterialTextures`, and a separate GLTF cleanup implementation in `worldDiversity.ts`). The GLTF helper deduplicated texture UUIDs before disposal, which is correct for ordinary GLTF textures but does not release one shared-cache reference per owning material.

## Implementation

- Added `src/rendering/resourceOwnership.ts` as the common Three.js resource-disposal policy. It deduplicates geometry/material disposal, handles ordinary texture ownership once per batch, releases reference-counted textures once per distinct material owner, supports transferred texture UUIDs and protected shared environment alpha textures, and makes repeated material disposal inert.
- Routed `disposeMaterialTextures` through the common policy. Replaced `worldDiversity.ts`'s separate loaded-GLTF and owned-resource disposal loops with it. Kept the existing `worldDiversity` export as a compatibility re-export for its tests and current imports.
- Extracted the world replacement teardown order into `src/app/worldSessionLifecycle.ts`. `GameApp.makeWorld()` delegates world-owned systems, temporary barrel and ground meshes, structures, physics and Environment cleanup to that module. Save and world identity paths are unchanged.
- Added regressions for shared-cache owner counts, deduplicated ordinary GLTF textures, transferred texture retention and world teardown order.

## Deterministic before/after ownership measurement

One cached texture is acquired by two distinct materials and both materials are then released as one loaded-scene batch.

| Metric | Previous GLTF cleanup | Shared policy |
| --- | ---: | ---: |
| Cache owner references before teardown | 2 | 2 |
| Releases performed for the cached texture | 1 | 2 |
| Owner references after teardown | **1 left active** | **0** |
| Underlying texture disposal events | 0 (cache remains active) | 1 (on final owner release) |

The regression executes the shared-policy path and asserts zero active refs and exactly one underlying GPU disposal event. This is a deterministic lifecycle/resource-count measurement, not an FPS, GPU-time or device-memory benchmark. No claim is made that frame time changed.

## Validation

- Before implementation, the three relevant baseline test files passed 22/22.
- After implementation, focused material ownership, world-diversity, world-session lifecycle and HeldItem tests passed **25/25**.
- Full `npm test`: **121 files passed; 954 tests passed, 1 skipped**. The pre-existing skipped test remains skipped and is not counted as a pass.
- `npx tsc --noEmit`: passed.
- `npm run build`: passed. Vite still reports the existing advisory that the main chunk exceeds 500 kB. No QA-specific production wiring was changed.
- `git diff --check`: passed.

Browser QA was not repeated because there was no rendering or gameplay behavior change. The resource ownership regression is covered with disposable-event and reference-count assertions. No hardware FPS benchmark was run.

## Remaining risks

- `renderer.info.memory` is not a hardware VRAM measurement and was not used to claim device-memory savings.
- The package reduces retained shared-cache references in the tested multi-owner teardown case. It does not claim that every external Three.js consumer across every browser lifecycle has been instrumented.
- Full Release QA remains a separate release gate. The source remains on the existing development version and `main`, tags and releases are untouched.
