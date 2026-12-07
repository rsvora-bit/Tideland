# Approved Development Island material prototype

This catalog records the two owner-approved CC0 materials for the isolated Development Island prototype. Neither is assigned to the normal generated world.

## Sources and license

- [Poly Haven rock_01](https://polyhaven.com/a/rock_01), source author Rob Tuytel, [Poly Haven license](https://polyhaven.com/license) (CC0). Downloaded the 2K JPG Diffuse, Normal GL, and Rough maps only.
- [ambientCG Ground085](https://ambientcg.com/view?id=Ground085), [ambientCG license](https://docs.ambientcg.com/license/) (CC0 1.0). Selected the 2K JPG Color, NormalGL, and Roughness maps. AO, displacement, and authoring/project files are not retained or used.

Each source map is 2048 × 2048. Source filenames, byte counts, SHA-256 values, and all variant hashes are in [`manifest.json`](../public/assets/development-island/materials/manifest.json). The source maps are intentionally not shipped; the manifest records their identities so they can be independently re-downloaded and verified.

## Processing and runtime behavior

`scripts/prepare-development-island-textures.mjs` produces 512, 1024, and 2048 pixel WebP variants from the approved 2K source maps using Sharp/Lanczos3. It does not upscale. Albedo and roughness are encoded as WebP quality 92; normal maps use lossless WebP after vector renormalization at every output pixel. The renderer treats albedo as sRGB and normal/roughness as linear data. Three.js generates mipmaps and applies supported anisotropic filtering. The runtime resolver requests the selected file directly, caches maps while referenced, and disposes them after the candidate is switched off.

Compressed asset payload by material and resolution:

| Material | 512 px (3 maps) | 1024 px (3 maps) | 2048 px (3 maps) |
| --- | ---: | ---: | ---: |
| rock_01 | 528,392 B | 2,479,974 B | 10,032,778 B |
| Ground085 | 778,326 B | 3,390,564 B | 13,452,886 B |

The approximate decoded GPU allocation is `width × height × 4 bytes × 4/3 mip overhead × 3 maps`; it is a budget estimate, not a driver-reported allocation. At 2048 px that is about 64 MiB for one three-map material. `renderer.info.memory.textures` reports texture count and does not report GPU bytes.

Ultra retains its 16× filter preset, while the first approved prototype caps texture maps at 2048 px because that is the largest approved source. Texture quality and render scale are independent. Hardware anisotropy is clamped to the device's reported maximum.

## Test fixtures

The Development Island Hub contains paired original and candidate sample meshes. Each A/B comparison uses the same fixture geometry, camera, time of day, weather, lighting, render scale, and fixed 2× filtering for the texture-resolution matrix; only the selected material/variant changes. Test meshes have no colliders and do not change gameplay geometry. Candidate map errors restore the original preview. All candidate controls and maps are isolated to the temporary Testing Mode session.

## Browser QA capture record — 2026-12-07

Headed Chrome 158 reported `ANGLE (Apple, ANGLE Metal Renderer: Apple M5, Unspecified Version)`, vendor `Google Inc. (Apple)`, 1920 × 1080 viewport, DPR 1, maximum anisotropy 16. The Development Island QA passed all four preset mappings and the 16 material/resolution A/B combinations, verified only the selected three map URLs were requested, confirmed each decoded image dimension, and observed resource release after returning to Original. The expected failed-albedo case restored Original without retaining partial candidate textures. Save/settings immutability, reset/reload exit, and zero unexpected browser errors also passed.

Screenshot and telemetry artifacts are under the ignored local directory `test-results/development-island/`. There are 16 `material-{rock-01,ground-085}-{low,medium,high,ultra}-{original,candidate}.png` images plus 18 Development Island overview/zone/weather/control screenshots. `material-performance.json` records RAF FPS/frame intervals from 32.8–44.5 FPS (35.73 average across eight capture points) for the small fixture. These intervals are not GPU timing and not representative of the full world. Simulation was paused during the image matrix and the test asserted exact camera-pose matches for all eight A/B pairs. Estimated memory is 4/16/64 MiB per three-map variant at 512/1024/2048 px, not measured VRAM.

To regenerate variants, download only the named maps into `/tmp/tideland-approved-assets/rock_01/` and `/tmp/tideland-approved-assets/Ground085/selected/` as `albedo.jpg`, `normal.jpg`, and `roughness.jpg`, then run:

```sh
npm run prepare:development-materials
```

The prototype accepts texture quality up to 2048 px; 4096 px is not offered until a separately approved 4K source is available.
