# Tideland Development Island

## Selected static prop candidates

The Construction review dock can show six owner-selected Poly Haven CC0 candidates: `barrel_03`, `wooden_crate_01`, `old_military_crate`, `plastic_crate_01`, `metal_jerrycan`, and the bounded `sand_rocks_small_01` rock pilot. Its four verified simplification levels switch through the existing Three.js `LOD` object at 12, 30, and 56 m; hysteresis limits flicker around thresholds. The rock pilot's geometry binary uses lossless `EXT_meshopt_compression`: the 6,842,470-byte simplified payload is 4,507,512 bytes on disk (34.1% smaller), with decoded attributes and oriented triangles verified. All candidates load from their 1K glTF packages into a separate Development Island-only display row. The row can be shown or hidden from the dock; these candidates have no game-world placements, resource IDs, collision proxies, save writes, or production-world defaults. Their provider map channels stay in the glTF PBR convention (base color sRGB; OpenGL normal and packed metallic-roughness linear).

Official provider manifests in `src/rendering/approved*Sources.json` record dimensions, CC0 source URLs, provider file-list hashes, source SHA-256 values, and runtime output hashes. Run `node scripts/verify-selected-static-props.mjs` to verify these assets. Candidate review status does not constitute visual approval or full-world promotion.

Status: implemented on `dev/v0.17.0-world-overhaul`; candidate work is not released. It is a reusable test fixture inside the real game runtime, not a separate renderer or player world.

## Fixture identity and layout

- ID: `tideland-development-island` · seed `731942`
- Layout version `8` · route version `development-island-layout-v8`
- Footprint `1024 × 1024 m`, 512 terrain intervals, still 2 m each (layouts 5 and 6 were 512 m, layout 4 was 320 m; all older zones keep their IDs and coordinates)
- The transport land in the east (centre 352, 0) is described by `DEVELOPMENT_EAST` and `src/world/developmentTransport.ts`: a rail line drawn by hand, then the planner of the main island for roads, junctions, car parks, passing tracks and the terminal
- Zone IDs, coordinates, paths and planting live in `src/world/developmentIsland.ts`; steps, slopes, walls, signs and other yard pieces in `src/rendering/developmentYards.ts`. Moving an established zone needs a new layout version.

| Zone | ID | What to test there |
| --- | --- | --- |
| 0 Hub | `hub` | Start and the panel |
| A Forest | `grove` | Dense wood, large bushes, a row of all ten trees: wind, shade, light through leaves, LOD |
| B Mining | `mining` | Every ore in three models and every tree: strike marks, particles, sounds |
| C Water | `coast` | Shore, shallows, depth poles, deep water in the east, three rain collectors at different levels |
| D Light and weather | `light` | Campfire, furnace, generator, lamps; views for sunrise, sunset, fog and storm |
| E Physics | `physics` | Logs, large rocks, steps 20/35/50 cm, slopes 15/30/45/60°, gaps .7/.9/1.2 m, walls, throwing lane |
| F Building | `construction` | Every piece in wood, stone and metal, a finished hut of each, all stations |
| G Graphics styles | `styles` | Material spheres for Original, Cinematic Coast and Vibrant Survival |
| H Birds and sound | `sound` | Perch trees and distance marks 5 to 30 m |
| I Places | `places` | Nineteen kinds of locations (three more stand in the east) with loot, notes and signs |
| M New in v0.20 | `new` | New items, stations and building pieces |
| N Lake and stream | `fresh` | The older lake and brook |
| O Terminal and trains | `trains` | Four engines, seven wagons, coupling, loading, points, signals, three passing tracks, barrel fire |
| P River and bridges | `river` | River with its mouth, road and railway bridge, footbridge, lake without sea waves, water wheel, fishing |
| Q Metro entrance | `metro` | Car park, stairs, sign, zip line on the hill |
| R Metro platform | `platform` | Lit hall and tunnel, trains, map level Underground |
| S Power and air drop | `power` | Petrol station, substation, lighthouse, supply plane |
| T Bicycle | `road` | Two bicycles: causeway, asphalt and sand, hill, bridge in zone P |
| U Boats and diving | `sea` | Kayak, two boats, submarine, diving gear, tank refill, salt water and a fire |
| V Laboratory under the sea | `lab` | A complete small laboratory; zone U leads back |
| J Mountain, K Rock, L Plant samples | `terrain`, `rock`, `forest` | The older terrain, rock and plant samples |

**Shift+F3** opens the panel: a map with every zone and place (a click travels there), time of day and weather, graphics style, calling a bird species, playing a sound from ahead, right, behind or left at 5 to 40 m, and supplies for mining, building, throwing, water and night. Signs in the world are in Czech and English.

Checks: `npm run test:development-yards` walks the steps, slopes, gaps and all places with real collisions and checks loot, sounds by direction, sky, birds and an untouched save. `npm run test:development-island` keeps the older material and plant checks. Its `world` scope waits for a replacement of old rock materials that the v0.19 rock models no longer use, and stops there; the same happened before layout 5.

The fixture uses the normal Three.js renderer, terrain/material code, atmosphere/water, weather, lighting and Rapier setup. It has its own fixed places and loot instead of the procedural layout of a normal world. The regular world constructor and save-generation identity are unchanged.

Layout v4 retains layout v3's deterministic 19 m clearance around the three matched fern Original/Candidate samples at `(12, 37)`, `(20, 37)` and `(28, 37)`, and adds isolated stone and metal construction walls. Development Island trees, bushes, grass, shrubs and ground-cover instances are excluded from this showcase patch so the tested silhouettes remain visible. This exclusion is fixture-only; ordinary world placement is unchanged.

The current material selector includes 61 source-backed candidate profiles: the original pilots, rock, soil/gravel, coast-sand, grass/forest-ground, snow/ice, bark, wood, masonry, metal/industrial, equipment and water-detail groups. `rock_ground` previews on actual island rocks; bark candidates apply to real UV-bearing tree trunk instances; wood, masonry and metal candidates target actual structure-grade meshes; terrain and coast surfaces preview through the existing conforming terrain patch. All are exact selected CC0 sources, capped at genuine source resolution with physical tile scales and reproducible provenance in source/output manifests. They are reversible Development Island candidates, not ordinary-world defaults.

Forest also contains three clearly separated atlas-inspection cards: ambientCG `LeafSet005`, `LeafSet023`, and Poly Haven `periwinkle_plant`. They retain each provider atlas UV layout and use verified albedo, OpenGL normal, roughness, and opacity channels. Opacity is composited into lossless WebP albedo alpha and runtime mipmaps preserve alpha-test coverage. Low loads the 512 px long edge; Medium/High/Ultra load the maximum genuine 1024 px source. Changing presets replaces and disposes prior atlas map references. These are inspection cards only: they are not plant models and are not assigned to foliage UVs. Periwinkle's model geometry and all UV/world use remain explicitly unapproved. No physical scale is inferred for any atlas. Provenance and exact source/output hashes are in `approvedAmbientCGLeafAtlasSources.json`, `approvedPolyHavenPeriwinkleAtlasSources.json`, and the generated `leaf-atlases/manifest.json`.

## Controls

From the main menu, choose **Development Island** to enter the fixture directly without starting a normal world or selecting a save slot. This starts the same isolated Testing Mode session used by the existing **Shift+F3 → Launch Development Island** path; both entry points remain available. Testing Mode's existing **Launch Test World** remains available.

In **Shift+F3 → Launch Test World**, the temporary no-save material dock provides **Preview All Families in Test World**. It loads 34 selected material candidates at the genuine 512 px tier and applies them to generated-world rocks, tree trunks, construction, equipment and terrain; the same reversible preview activates both approved coastal foam masks in the existing water shader. The **Terrain Biome Pair** selector now exposes 18 combinations that cover every currently integrated terrain candidate, including the owner-scaled ambientCG Ground025 + Ground061 pair, Ice002 and wet Ground056. Candidate terrain uses physical triplanar coordinates, each family's existing terrain mask, and normalized combined weights capped at 94%; available ambientCG AO maps are also triplanarly sampled into indirect diffuse lighting; the Ground025/Ground061 combined pair omits only its two candidate normal samplers to stay within WebGL texture-unit limits, while the full normal maps remain available in individual previews. The original biome blend, wetness, tide, slope and terrain geometry remain active. All preview maps are acquired once at preview start, so switching pairs does not fetch or decode more textures; the pair control updates only terrain shader layers and leaves rock, bark, structure and equipment bindings untouched. The shader remains capped at two terrain layers to bound fragment samplers. The current seed has no cliff instances, so cliff-specific `rock_face` has no target in that combined run. **Restore Original Materials** restores original surfaces and water settings and releases candidate map references. The preview is allowed only in sticky, null-save-slot Testing Mode; ordinary saved worlds refuse the temporary water/foam control. It does not update settings or player saves, and does not approve candidates for normal-world defaults.

On the Development Island, **Show Material Families** presents all 61 registered surface candidates together at 512 px and enables all nine prepared vegetation model families for side-by-side review. The decoded texture allocation estimate is about 245.3 MiB; it is calculated from map dimensions and is not measured GPU memory. This includes owner-scaled Ground025, Ground061, Bark004, Fabric001, Rope003 and Metal037. Use the individual material selector to inspect higher available resolutions; the gallery stays at 512 px to keep the combined review below its 350 MiB bound. Headed Chrome / Apple M5 Metal QA verifies every map upload, sample visibility, reset/exit and unchanged save/settings. Hiding the gallery restores the samples, vegetation and camera and releases its cache references. Foam masks and SurfaceImperfections remain in their specialized water and detail-overlay controls. The `fir_tree_01` candidate uses the exact selected Poly Haven CC0 model, three source variants and a verified meshopt-compressed LOD chain (449,550 / 247,301 / 126,134 / 65,443 triangles per grouped asset); it remains hidden unless selected and does not alter ordinary worlds.

- Use the numbered map buttons to teleport to a zone. Camera yaw and pitch are calculated from each fixed view point and focus target. Construction uses a separate view position so the player does not spawn inside the sample building.
- Zone marker plinths are compact and offset 3.1 m from each landing point. `this.stone` uses the revision-6 world-space triplanar shader intended for instanced rock batches; copying its texture maps to ordinary marker box/cylinder meshes sampled those maps with invalid local UVs and rendered them black. Markers now use a dedicated lit PBR stone-color profile with the shared wetness response and no instanced maps. Browser QA checks the marker material contract.
- Day and night controls modify only the temporary simulation.
- Cycle Graphics Preset applies the game's real Low, Medium, High and Ultra settings at runtime.
- Reset rebuilds the same seed and fixture; Exit / Reload returns to the menu and clears the sticky test-session lock.
- Existing Testing Mode tools remain available, including weather and F3 performance telemetry.

The Low preset applies the current actual game configuration: render scale 0.70, no shadows or post-processing, reduced foliage density/distance, and Low water/weather quality. Changes made on the island are not written to the user's normal settings.

**Texture-resolution note:** Graphics Settings 3.0 now keeps texture resolution, filtering, model quality, and render scale independent. The Development Island pilot directly requests 512/1024/2048 px files for Low/Medium/High; Ultra caps to the approved 2048 px source while retaining its 16× filtering request (clamped to hardware). The pilot does not yet convert procedural/authored production-world maps into this variant system.

## Save and settings safety

Development Island starts with a null save slot and the existing sticky `testingSessionDirty` guard. Manual and automatic game-save paths, beforeunload save behavior, normal save slots and existing localStorage keys remain protected. `GameApp.applySettings` now separates runtime application from persistence; settings changes during a testing session are not saved. The direct menu entry uses this same guarded launch; browser QA verifies blocked saves and byte-identical local storage through direct entry and exit. Exit uses a full page reload so Testing Mode cannot be disabled while the session's save lock is still active.

Do not use owner player saves for QA. The browser test creates its own ordinary slot in an isolated temporary browser profile, snapshots localStorage, and verifies byte-for-byte equality after island entry, preset changes, reset and reload.

## Current scope and known limits

- The six existing zones and repeatable camera views are in place. Construction contains four wooden samples plus stone and metal wall fixtures so the shared selector can target each grade independently.
- The 11 selected masonry/metal/industrial candidates share the same source-hash-verifying 1K intake and the existing 512/1024 WebP cache. In the construction selector, stone and metal materials change only the corresponding grade material slots on the island fixtures; the authored test walls use the existing grade models and colliders. There is no ordinary-world rollout.
- The two owner-approved CC0 materials are enabled only on the Development Island. `rock_01` switches actual UV-bearing rock, cliff, pebble and resource meshes; `Ground085` overlays a feathered, terrain-conforming 16 × 16 m patch in the temperate part of the Terrain zone at (-46, -58). The original terrain/rock geometry, colliders and ordinary-world materials remain unchanged. Hub sample meshes remain as convenient close-up controls.
- Current controls provide fixed day/night choices and the existing Testing Mode weather selector, not a new time/weather editor.
- The 320 m island is a visual and functional fixture. Its performance is not representative of the full game world.
- LeafSet atlas cards validate source maps, alpha cutout, and mip coverage only. Their atlas layout has no approved model/UV integration or real-world scale, so they do not count as integrated plant models or production foliage materials.
- Low selects actual 512 px variants for the approved pilot maps; procedural production-world maps are not yet variant-managed.

## QA evidence

Run `npm run test:development-island` with the production preview available. A visible browser is used on this Mac because headless SwiftShader closed before the game bridge loaded:

```sh
TIDELAND_QA_HEADED=1 npm run test:development-island
```

The latest local run passed in headed Chrome 158 using `ANGLE Metal Renderer: Apple M5`, at a 1920 × 1080 viewport and DPR 1. It checked the fixed identity/markers, six zone teleports, daylight/night/weather, four preset mappings, exact downloaded image dimensions and network URLs, candidate visibility and renderer texture disposal, expected failure fallback, blocked manual save, byte-identical save/settings storage, reset/reload exit, and zero unexpected browser console/page errors. It additionally delayed candidate requests to exercise rapid material switching and reset during an asynchronous load; stale loads did not replace the current material or retain candidate maps. The browser test captured overview, zones, marker close-up, night water, preset controls and 16 matched sample-material images plus actual rock/terrain and dry/storm comparisons. The A/B contact sheet, capture manifest and telemetry are local, ignored artifacts under `test-results/development-island-owner-review/`; CI uploads this directory as `tideland-development-island-visual-review-world`. Screenshots are QA evidence, not committed to source history.

The latest material QA FPS values are short-run animation-frame intervals on the small fixture (44.4–45.6 FPS; 44.85 average across eight capture points), not GPU frametime and not representative of the full world. The QA paused simulation during the material matrix and asserted camera position, rotation, FOV, time, and weather were identical for each A/B pair. It held render scale and filtering constant while comparing texture resolutions. The estimated decoded memory was 4 MiB / 16 MiB / 64 MiB per three-map set at 512 / 1024 / 2048 px; these are estimates, not measured VRAM. Headed Chrome could not acquire Pointer Lock because this runner reported `WrongDocumentError`; panel hit testing and normal mouse interaction passed, while CI retains the required lock acquisition check.

Unit coverage is in `tests/unit/world/developmentIsland.test.ts`; the browser isolation flow is `scripts/qa/rendering/development-island-qa.mjs`.

## Shift+F3 mouse and Pointer Lock behavior

Shift+F3 opens the Testing Mode / Development Island panel as a mouse-accessible overlay. If gameplay currently owns Pointer Lock, opening the panel releases it intentionally and keeps the current game screen active. Panel clicks are not forwarded to gameplay input, and the first canvas click after closing the panel only requests Pointer Lock; it does not use or attack with the held item. Browser QA checks the gameplay mouse-action counter as well as `leftDown` to detect accidental attacks. `npm run test:development-island` logs the pointer-lock state and `elementsFromPoint()` stack at the real launch button before its normal mouse click. A browser that rejects Pointer Lock reports the browser error and marks only the lock re-acquisition check as skipped; hit testing, panel interaction, no-pause and no-gameplay-click assertions still run.

The Development Island and material asset browser checks run once in the `world` member of the browser-save CI matrix. CI sets `TIDELAND_REQUIRE_POINTER_LOCK=1`, so failure to acquire or restore Pointer Lock fails that regression check and prints the recorded browser error and hit stack. `testing-mode-qa.mjs` continues to run in both `world` and `save` scopes, preserving their separate existing coverage.

## Approved material A/B prototype

The Development Island has matched Hub comparison meshes and actual target surfaces. Use the main-menu **Development Island** entry or Shift+F3 → Testing Mode → Launch Development Island, then the pinned **Materials · Development Island** dock. Choose the material, Original/Candidate and 512/1024/2048 px variant. Candidate mode loads only the selected files and reports the material name, actual decoded dimensions, number of rock meshes, tree trunk instances or terrain patch affected, map count, estimated memory, anisotropy and recent RAF FPS/frame interval. Original restores original material references and releases candidate maps. Texture Quality and Model Quality can also be edited in Graphics Settings; changes are temporary while Testing Mode is dirty.

The test uses the real Three.js scene, lighting, atmosphere, rain wetness and camera. The Ground085 patch is in the temperate part of the Terrain zone at the fixed layout coordinate (-46, -58), follows the fixture terrain height and has UV coordinates at 2 m per repeat. Rock source scale is documented as 1.5 m and uses a nominal 4/3 repeat for roughly 2 m of local rock UV domain; per-instance scaling means apparent world texel size is not fully invariant. Candidate maps change no collision or gameplay geometry. The two approved sources, processing details, per-file hashes and sizes are in [APPROVED-DEVELOPMENT-MATERIALS.md](APPROVED-DEVELOPMENT-MATERIALS.md). `npm run test:development-material-assets` validates all shipped variant files, and `npm run test:development-island` verifies direct network selection, actual image dimensions, real surface targets, preset mapping, fallback, resource release, zone headings, and save/settings isolation. QA captures are local ignored artifacts; CI uploads the visual-review artifact. They are not committed to source history.

## Future material promotion contract

Owner selects an exact asset ID → verify license and file hashes → evaluate it on this island with the shared production material path at Low and higher presets → owner visual/technical approval → integrate the same asset/material path into the normal world → validate full-world seeds, saves, performance, collisions and LOD → final owner approval. Do not create a fake candidate variant or promote a material because it only looks good on the fixture.

## Next implementation dependency

See [Graphics Settings 3.0](GRAPHICS-SETTINGS-3.md) for implemented independent texture/model settings and the current Development Island material-variant scope. Owner visual acceptance and any production-world promotion remain separate decisions.

## Permanent main-menu entry

The menu's **Development Island / Vývojový ostrov** entry launches the existing deterministic island through the normal loading flow with a null save slot and sticky testing guard. F3 and Testing Mode entry points remain available. Exit / Reload returns to the menu and resets temporary settings. The previous menu-entry commit is `43b679322e5f7dd9d1ddea40eccddc39f1fb5150`; this follow-up keeps it and adds zone marker/material review behavior.

## CP30 selected rock family candidates

The material selector now includes `rock_boulder_dry`, `rock_face`, `mossy_rock`, `seaside_rock`, and `rock_boulder_cracked` from the exact owner selection register. They use the existing shared cache, surface weather response and Original/Candidate path. Candidate mode targets all UV-bearing rock/cliff/pebble/resource meshes on the island; no ordinary generated world uses these materials.

Their provider source maps are native 1K JPGs. Low loads 512 px and all larger requested presets load the maximum genuine 1024 px source. The HUD/status string reports the actual loaded size. Per-material physical tile width and input/output hashes are in [`approvedRockFamilySources.json`](../src/rendering/approvedRockFamilySources.json) and [`approved-rock-family.json`](../public/assets/development-island/materials/approved-rock-family.json). Derived normal maps are renormalized and lossless; albedo and roughness are WebP quality 92. The all-material headed QA includes four preset variants per family, real surface A/B at Ultra, reset/stale-load/disposal and storage isolation.


## CP31 selected soil candidates

`dirt`, `mud_forest` and `forest_floor` now appear in the existing material selector as separate Original/Candidate entries. Candidate mode reuses the shared cache and wetness response, applying only to the same feathered, conforming terrain patch used for Ground085; terrain heights, biome generation, collisions, saves and ordinary-world materials are unchanged. The original ground sample and each candidate fixture use a two-metre UV reference; physical widths from source metadata adjust map tiling. Low requests the real 512 map; Medium, High and Ultra resolve to the 1K source maximum.

The 12 December batches added `rock_path`, `gravel_ground_01`, and `dirt_aerial_03` with 2 m, 3 m, and 25 m source widths, plus `sand_01`, `coast_sand_01`, and `aerial_beach_01` at 1.5 m, 15 m, and 30 m. Those sizes determine UV repeat. They use verified 512/1024 maps and remain Development Island only; manifests record provider hashes and processing.

The source/output manifest verifier, nine focused material-profile unit tests, production build and headed Chrome material QA passed on the CP31 working tree. QA captured 111 images with a labeled contact sheet and complete manifest outside Git at `../../outputs/overnight/2026-12-11/04-terrain-materials/material-qa/`. As with rock surfaces, island captures do not imply owner acceptance or full-world readiness.

The grass/forest-ground batch (`sparse_grass`, `withered_grass`, `grass_path_2`, `aerial_grass_rock`, `forrest_ground_01`) uses the same terrain A/B patch with 1–15 m source widths and native 1K caps. It changes no procedural foliage, tree interactions, or world generation.

The snow batch (`snow_02`, `snow_03`, `snow_field_aerial`) uses the shared terrain A/B patch at verified 2 m/80 m tile scales. It does not create snow behavior or alter world biomes.


## Selected tree bark candidates — 2026-12-12

Four exact Poly Haven CC0 bark assets are integrated into the shared material selector/cache. Candidate mode applies their material to existing island tree trunk instanced meshes only; instance layout, tree geometry, ordinary-world rendering and colliders do not change. `jolcham_oak_bark_01` has a 1 × 2 m portrait source and its generated maps retain the source aspect ratio at 512 × 1024 and 1024 × 2048. See [approved material provenance](APPROVED-DEVELOPMENT-MATERIALS.md). Targeted material QA: `TIDELAND_QA_MATERIALS=pine-bark,knotted-pine-bark,jolcham-oak-bark-01,tree-bark-03`.


## Selected construction wood candidates — 2026-12-12

Six exact selected Poly Haven CC0 wood maps can be previewed on actual wood slots of the existing island construction fixtures. The material path preserves the fixture geometry and original material references for reset; `StructureRenderer` reapplies an active candidate after a legitimate structure sync and restores on reset/exit. Candidate setting is gated by the isolated Development Island session; regular worlds never receive the candidate. To check only these wood profiles, run `TIDELAND_QA_MATERIALS=wood-planks,raw-wooden-floor-01,wooden-rough-planks,rough-wood,medieval-wood,worn-planks npm run test:development-island`.

### AmbientCG terrain candidates

The material selector includes two additional isolated terrain previews: Grass001 (1.4 m physical tile) and Ground056 wet beach sand (1.6 m). Each has source-derived 512 px and 1024 px Color, OpenGL Normal, and Roughness maps. High/Ultra resolve to the highest available 1024 px map without upscaling. The previews use the shared material variant cache and weather response and do not alter normal-world terrain. Ambient Occlusion and displacement maps are present in the official packages but are not consumed by the current runtime shader.

The material selector also includes ambientCG Bark014 as an island-only candidate on the existing instanced trunk geometry. The physical tile is 1.2 m, with 512/1024 source-derived variants; geometry, placement, resource identity and normal-world bark remain unchanged.

The Forest teleport now frames the fern showcase from approximately 7 m away. The three matched Original/Candidate instances are grouped across an 8 m row within the existing 19 m vegetation-free clearing, so nearby foliage does not block the A/B view. This adjusts only the Development Island camera/sample layout; it does not affect ordinary-world forests or save data.

All Development Island GLTF vegetation candidates with alpha-tested base-color maps now use shared coverage-preserving RGBA mip chains. This keeps masked leaf and grass silhouettes from thinning as they move into lower mip levels. The texture is cached per source map and is released through the island's existing reset/exit resource cleanup. Browser QA checks every candidate cutout map and verifies the 11 levels down to 1 × 1; the ordinary-world foliage path is unchanged.

### Poly Haven shrub_02 model candidate

The vegetation selector adds **Candidate · shrub_02 LOD** beside the procedural Original and existing fern_02 candidate. It uses the exact selected Poly Haven CC0 model, its native 1K albedo, OpenGL normal and packed AO/roughness/metallic map, and four source-geometry LODs. Three instanced samples appear in the cleared Forest showcase; wind and weather response use the existing vegetation/material hooks. LOD selection follows the existing near-to-far camera thresholds. Returning to Original hides the model candidates and restores the procedural shrub samples. All imported model geometry and materials are tracked by the existing environment disposal path. This asset remains a Development Island preview; there is no normal-world placement, collider, save-schema or resource-ID change.

The exact model source hash, provider file MD5/SHA-256, runtime file hashes, physical dimensions and triangle counts are recorded in [`approvedShrub02Sources.json`](../src/rendering/approvedShrub02Sources.json) and the bundled [`shrub-02-manifest.json`](../public/assets/development-island/vegetation/shrub-02/shrub-02-manifest.json). Rebuild the derived geometry with `npm run prepare:shrub-02` (the script fetches only the registered official files and checks provider hashes; an existing verified source cache can be supplied through `TIDELAND_SHRUB_02_SOURCE`). Verify it with `npm run verify:shrub-02`. `npm run test:development-vegetation` checks the manifest, fern and shrub LODs, real-browser candidate switching, reset/exit and save/settings isolation. Latest local headed Chrome run used ANGLE Metal Apple M5; Pointer Lock acquisition could not be exercised by Playwright because the automation document reports `WrongDocumentError`, while real F3 hit-testing and clicks passed.

### Poly Haven celandine_01 candidate

The same shared vegetation candidate path now previews the selected Poly Haven CC0 `celandine_01` GLTF in the Forest showcase. It keeps the original meadow-tuft instancing as its reversible baseline and adds three instanced candidate samples using the official 1K albedo, OpenGL normal and packed AO/roughness/metallic maps. The generated LOD0–LOD3 budgets are 8,966 / 6,718 / 6,692 / 1,253 triangles for the three displayed instances; the final LOD can simplify foliage borders more aggressively. The candidate uses the existing wind and wet-weather response and remains island-only.

Provider source GLTF SHA-256, file MD5/SHA-256, source dimensions, output hashes and exact license are in [`approvedCelandine01Sources.json`](../src/rendering/approvedCelandine01Sources.json) and [`celandine-01-manifest.json`](../public/assets/development-island/vegetation/celandine-01/celandine-01-manifest.json). Use `npm run prepare:celandine-01` to fetch only the approved provider files and generate the four LODs, then `npm run verify:celandine-01` to verify provenance and outputs. `npm run test:development-vegetation` includes its Original/Candidate browser check.


### Poly Haven shrub_01 model candidate

The shared vegetation model selector now includes the exact selected Poly Haven CC0 `shrub_01` model. It uses the official 1K albedo, OpenGL normal and packed AO/roughness/metallic maps, four generated LOD levels, and the same instanced wind/wetness and disposal path as `shrub_02` and `celandine_01`. Three samples are isolated in a separate row in the Forest showcase; Original keeps the procedural understory geometry. LOD0–LOD3 totals for all three instances are 156,012 / 85,806 / 43,682 / 21,840 triangles. It remains Development Island only.

The exact source package and output hashes are recorded in [`approvedShrub01Sources.json`](../src/rendering/approvedShrub01Sources.json) and [`shrub-01-manifest.json`](../public/assets/development-island/vegetation/shrub-01/shrub-01-manifest.json). Use `npm run prepare:shrub-01` and `npm run verify:shrub-01`; the general vegetation QA includes a real-browser Original/Candidate check. The LOD processor handles source index arrays with an iterative min/max scan, including this model’s large geometry.
