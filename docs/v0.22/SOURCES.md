# Sources of v0.22

Looked at on 2026-12-30. No code, model, texture, sound or text was taken from any of them. All models are made by the scripts in `tools/world-art`, all sounds by `src/audio/synth.ts`.

## Rust, only as a reference for how systems work together

| Page | State when checked |
| --- | --- |
| [Ore nodes](https://wiki.facepunch.com/rust/Ore_nodes), [Fishing](https://wiki.facepunch.com/rust/Fishing), [Farming](https://wiki.facepunch.com/rust/Farming_Basics), [Animals](https://wiki.facepunch.com/rust/Animals), [Outpost](https://wiki.facepunch.com/rust/Outpost), [Recycler](https://wiki.facepunch.com/rust/Recycler), [Safe zone recycler](https://wiki.facepunch.com/rust/Safe_Zone_Recycler) | reachable; the wiki shows only "a long time ago" as the date and no licence, so treat it as dated and as reserved by its owner |
| [Harbor](https://rust.fandom.com/wiki/Harbor) | did not open for automated reading (402); not used for the Harbor of Tideland |

Numbers of Tideland are its own: prices, times, yields and health were not copied.

## Technical documentation

| Page | Version in the repository | Note |
| --- | --- | --- |
| three.js: [InstancedMesh](https://threejs.org/docs/pages/InstancedMesh.html), [LOD](https://threejs.org/docs/pages/LOD.html), [Frustum](https://threejs.org/docs/pages/Frustum.html), [many objects](https://threejs.org/manual/pages/optimize-lots-of-objects.html) | 0.180.0 (MIT) | the pages show no revision, so behaviour was checked in the installed package |
| Rapier: [rigid bodies](https://rapier.rs/docs/user_guides/javascript/rigid_bodies/), [scene queries](https://rapier.rs/docs/user_guides/javascript/scene_queries/), [character controller](https://rapier.rs/docs/user_guides/javascript/character_controller/) | rapier3d-compat 0.19.3 (Apache-2.0) | **the guide describes 0.21**; behaviour was checked by tests on 0.19.3. It advises against teleporting kinematic bodies because of contacts; [PERFORMANCE.md](PERFORMANCE.md) says why the resting engine may do it |
| Blender: [glTF export](https://docs.blender.org/manual/en/latest/addons/import_export/scene_gltf2.html), [Python API](https://docs.blender.org/api/current/) | 5.2 | did not open for automated reading (403); the scripts were checked by running them in the installed Blender |
