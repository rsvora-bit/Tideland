# 03 — selected rock material family

Status: PASS — Development Island only; owner review required before production promotion
Started: 2026-12-11 22:23 CET
Completed: 2026-12-11 22:37 CET
Starting SHA: `401876419fb15853c102a6bd16a4617ff2ad50fd`
Result/source commit: `15969ed93537a9b6991b13c8f278bfdf4e49b28c` (this report and all implementation files are included in the commit).

## Work completed

Added the five exact owner-selected Poly Haven IDs `rock_boulder_dry`, `rock_face`, `mossy_rock`, `seaside_rock`, and `rock_boulder_cracked` to the Development Island's existing shared material cache and Original/Candidate selector. Candidate mode applies each profile to existing UV-bearing rock, cliff, pebble and resource-rock meshes, plus its Hub reference sample. It uses existing wet-surface response and the real 1.5 m reference scale. Existing `rock_01` UV repeat was preserved. No normal-world material, geometry, collider, resource ID, world generation or save changed.

Official Poly Haven 1K JPG diffuse, OpenGL `nor_gl`, and roughness maps were downloaded only for those five IDs. All 15 source files matched the provider API's size and MD5 and decoded at 1024 × 1024; source SHA-256 values, source URLs, authors, provider asset-group hashes, license, physical widths and exact map details are committed in `src/rendering/approvedRockFamilySources.json`. The generated runtime file manifest records 30 output hashes and every conversion step in `public/assets/development-island/materials/approved-rock-family.json`.

Only genuine 512 and 1024 variants are offered. 512 is a Lanczos3 downsample; 1024 preserves provider resolution. The normal channel is vector-renormalized and encoded losslessly. Albedo/roughness use WebP quality 92. For High/Ultra requests, the HUD correctly reports the 1024 px source cap rather than fabricating a larger variant.

## Commands and results

- `npm run build` — PASS; TypeScript and production Vite build. Existing large main-chunk advisory remains.
- `npm run test:development-material-assets` — PASS; original 18 WebP maps, all 30 selected-rock variants, and all 18 registered KTX2 maps verified by dimensions and SHA-256; KTX2 headers/mips/transcodes verified.
- `npx vitest run src/rendering/developmentMaterialVariants.test.ts` — PASS, 8/8 focused cases, including no-upscale cap for the 1K source.
- `npm test` — PASS, 71 files / 661 tests.
- Headed production-browser `TIDELAND_ISLAND_QA_SCOPE=material` — PASS in visible Chrome 158, 1920 × 1080, DPR 1, `ANGLE (Apple, ANGLE Metal Renderer: Apple M5, Unspecified Version)`. For all seven material IDs, four requested preset levels (28 combinations) loaded exactly the expected maps and dimensions; the five new IDs capped at 1024 on High/Ultra, updated 122 real rock meshes, and released all candidate-owned maps on Original. The test also passed all six KTX2 material/resolution sets, actual ASTC uploads, missing-file WebP fallback, fast switch, reset during a delayed request, disposal, ordinary-slot save/settings byte equality and no browser console/page errors.
- Full browser QA reports that visible Chrome rejected Pointer Lock acquisition with `WrongDocumentError`; only physical lock acquire/release checks were skipped by the existing optional local mode. Real trusted F3 transitions, button hit-tests/clicks, gameplay state and no unintended mouse action passed. CI's `TIDELAND_REQUIRE_POINTER_LOCK=1` remains the required host check.

All 28 selector/preset A/B pairs keep the same camera, time and clear weather. An additional matched Ultra Original/Candidate pair was captured on actual world rock meshes for each of the five new materials. The image contact sheet, screenshot captures, `capture-manifest.json`, `material-performance.json`, and QA progress are outside Git at `../../outputs/overnight/2026-12-11/03-rock-materials/material-qa/` relative to the repository. The complete capture manifest records 81 captures and labels the browser source build `4018764…-dirty`; that build corresponds to the CP30 implementation now committed as `fae607a`. The individually labeled actual-surface pairs use filename prefixes `23-rock-*`.

## Limits and next step

Source material tile widths come from Poly Haven metadata. Texture repetition is based on the 1.5 m pilot reference, but existing generated rock UVs and per-instance scales vary, so world-space texel density is not guaranteed identical on every mesh. New assets have 1K sources and do not provide a genuine 2K variant. Browser FPS values are requestAnimationFrame diagnostics, not GPU timing or whole-game performance. The captures are evidence for Roman's visual review, not owner approval. Continue with the exact selected soil/terrain group using the same source/hash discipline; keep these new families off in ordinary worlds.
