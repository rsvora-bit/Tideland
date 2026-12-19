# World Overhaul — source architecture audit

Static inspection of repository commit `45339a6c897ef0ca444a1beffca9d82a2cdd8d61`, 2026-12-07. Findings refer to code inspected at that commit, not runtime verification. No external assets selected, benchmark performed or game code implemented.

## Architecture and migration boundaries

| Area | Source | Current contract / implication |
| --- | --- | --- |
| World start | src/app/GameApp.ts (makeWorld/start, lines 115–138) | Disposes world subsystems; builds Environment, simulation, POIs, physics, map, renderers and resource state. Can reuse same-seed menu preview. Island must have distinct world-kind identity; same seed alone is insufficient. |
| Terrain | src/terrain/island.ts; src/core/types.ts | IslandTerrain is seed/generation/revision-driven; size and resolution derive from existing constants. WorldGeneration 1–5, WorldRevision 1–6. Do not overload saved identifiers for an authored fixture or resize normal worlds. |
| Environment | src/rendering/environment.ts (constructor/population) | Owns terrain mesh, Atmosphere, material instances, geometry/batches, nodes, colliders; populates trees, rocks, plants, grass, reeds, shore and decals. Separate authored placement from procedural population while reusing material and ownership paths. |
| Terrain and rocks | src/world/materials.ts; src/world/mineralMaps.ts | Procedural grass/dry/sand/dirt/snow and revision-6 mineral maps; shared terrain micro-normal; rock tint and shader wetness. Preserve legacy branches and shader contracts. First pilot: rock and soil. |
| Shared materials | src/rendering/materials.ts | Wood/bark, fabric, metal, authored GLB surface family mapping and weather/wind hooks. materialWithSurfaceFamily restores real Texture references after cloning. Define explicit shared-resource ownership; do not dispose a texture still used elsewhere. |
| Vegetation/rocks | src/world/models.ts; src/rendering/environment.ts | Procedural meshes plus authored GLBs; instancing, climate-selected variants, trunk/canopy splitting, LODs, stable resource identity. Existing generated-tree foliage uses vertex colors in its batching path; new leaf textures may require UV/material pipeline work rather than file replacement. |
| Structures/stations | src/building/StructureRenderer.ts; src/survival/StationRenderer.ts | Independently create material families and apply wetness. Must receive same approved profile when promoted; preserve snapping, state and colliders. |
| Props/landmarks | src/app/GameApp.ts; src/survival/WorldSurvival.ts | Revision-6 world initialization loads selected GLBs via document.baseURI and uses existing POI/gameplay positions. Preserve base-relative URLs for Pages/archives and do not equate render model replacement with collider replacement. |
| Atmosphere | src/world/atmosphere.ts | Ocean shader uses terrain height texture and terrain size, sky/weather/daylight and shadow quality. Island must provide compatible height data; do not use a disconnected water renderer. |
| Physics | src/physics/PhysicsWorld.ts | Terrain trimesh and separate prop/node/structure colliders. Use real collision route; preserve gameplay resource identity independent of rendering. |
| Testing Mode | src/app/GameApp.ts; src/ui/UI.ts; scripts/qa/world/testing-mode-qa.mjs | Current launch uses current seed, null save slot and sticky testingSessionDirty. Existing QA covers manual/unload save blocking and copied normal slots. Reuse this protection. |
| Settings | src/app/GameApp.ts applySettings (line 548); src/save/storage.ts | applySettings always calls saveSettings; sandbox graphics overrides could mutate ordinary settings. Separate applying runtime settings from persistence, clone settings and restore on exit/reload. |
| Benchmark | src/benchmark/protocol.ts; src/benchmark/routes.ts; GameApp | Existing seed 731942, route version 2.0.1 and six scenes. Preserve these benchmark identities and use separate fixture/version IDs for island captures. |

## Existing assets

The repository tree contains 31 GLB models and 31 corresponding collision sidecars in public/assets/world. tools/world-assets/catalog.json lists the IDs; the pipeline README documents original deterministic Blender generation with no external assets, meter scale, named LOD0/1/2 and coarse sidecar proxies. scripts/verify-world-assets.mjs checks catalog parity, proxy identity and model constraints, including 512 KiB per GLB. This is a static inventory, not a new verification run.

- 10 tree assets: broadleaf a/b/c, conifer a/b/c, alpine conifer, marsh/coastal trees, palm.
- 14 stone/cliff assets: small/medium/large variants a/b/c, coastal rock, alpine rock, cliff slabs a/b, broken stone; plus coastal_boulder_a.
- 6 other props: two shipwreck hulls, wreck section, driftwood, salvage crate and coastal drum.

Keep original models where they meet art/technical needs. No external asset is approved yet. Inventory remaining icons, held items, shaders and exact asset byte sizes during implementation as scoped; no claim of exhaustive license review or runtime residency.

## Island implementation order

1. Introduce explicit sandbox world-kind/session identity and pure fixture definitions; preserve normal-world constructor defaults and all saved generation IDs. Unit-test deterministic layout/marker bounds.
2. Extend Testing Mode entry with isolated session. Prevent normal save mutations and settings persistence; preserve sticky lock until safe teardown/reload. Test manual, auto, unload, delete/reset, failed start, same-seed preview, reload and settings changes.
3. Reuse real material factories/Environment ownership and terrain/physics contracts; implement a compact authored fixture before adding external assets. Avoid calling full procedural population for the small island. Keep legacy Testing Mode.
4. Add stable zones/cameras, baseline A/B controls, actual weather/time, fixture metadata and renderer telemetry. Make reset deterministic and release GPU/physics resources.
5. Establish real hardware reference captures before claiming visual/performance changes. Use fixed seed 731942 for full-world baseline; island receives separate fixture identity. No performance numbers generated in this audit.
6. Only after owner asset selection implement the first rock/soil material pilot using a shared profile consumed by island and full game.

## CI findings and correction

The existing archive gate only admitted the v0.15/v0.16 branch names. The workflow change accompanying this audit allows explicit workflow_dispatch on every dev branch to run unit/build, World, Save, Interface and Archive QA; keeps ordinary v0.17 pushes focused and retains existing older release-line push gates. RESUME-CHECKPOINT.md is classified as documentation. No runtime tests are weakened. Manual dispatch remains a separate release operation and its execution has not yet been verified. Workflow-only changes still rely on the current lightweight classifier; future CI-policy validation should explicitly test event routing.

## Gate status

Static source mapping complete for core world/material/testing paths. Phase 0 remains partial: actual matched hardware baseline, complete asset byte/hash inventory and relevant runtime verification pending. No new game code, normal saves, main, release tags or Pages changes authorized here.
