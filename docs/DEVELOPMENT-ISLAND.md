# Tideland Development Island

Status: implemented on `dev/v0.17.0-world-overhaul`; candidate work is not released. It is a reusable test fixture inside the real game runtime, not a separate renderer or player world.

## Fixture identity and layout

- ID: `tideland-development-island`
- Seed: `731942`
- Layout version: `1`
- Footprint: `320 × 320 m`, at 128 terrain intervals.
- The footprint is larger than the initial 256 m sketch so the existing 5th-generation terrain, shoreline shelf, elevation transitions and all six stable test areas fit without changing ordinary world dimensions or generation.
- The in-game map follows the owner-provided concept: terrain northwest, forest northeast, rock southwest, construction southeast, hub in the middle, coast near the southeast shore, with paths branching from the hub. The map is a navigation aid and is not to scale.
- Zone IDs and coordinates are defined in `src/world/developmentIsland.ts`. Do not rename an ID or move an established camera marker without incrementing the layout version and reviewing screenshot/benchmark comparability.

| Zone | Fixture purpose |
| --- | --- |
| terrain | Existing blended terrain materials, coast-to-highland slope and surface transitions |
| forest | Existing trees, foliage, ground cover, density and LOD |
| rock | Existing outcrops, boulders, rock/soil transitions and collisions |
| construction | Existing StructureRenderer wood foundation, wall, doorway and roof samples |
| hub | Repeatable central spawn and the island controls |
| coast | Existing shoreline, shallow water, wet sand, water rendering and weather |

The fixture uses the normal Three.js renderer, terrain/material code, atmosphere/water, weather, lighting and Rapier setup. It skips normal world POIs, loot and the large procedural layout. The regular world constructor and save-generation identity are unchanged.

## Controls

From the main menu, choose **Development Island** to enter the fixture directly without starting a normal world or selecting a save slot. This starts the same isolated Testing Mode session used by the existing **F3 → Launch Development Island** path; both entry points remain available. Testing Mode's existing **Launch Test World** remains available.

- Use the numbered map buttons to teleport to a zone. Camera yaw and pitch are calculated from each fixed view point and focus target. Construction uses a separate view position so the player does not spawn inside the sample building.
- Zone marker plinths are compact and offset 3.1 m from each landing point. Large pads overlapped uneven terrain and caused a black near-camera polygon at the Coast landing; the smaller raised marker and post remove that overlap while retaining visible zone markers.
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

- The six existing zones and repeatable camera views are in place, with four original wooden construction pieces.
- The two owner-approved CC0 materials are enabled as Development Island-only visual samples. They are not production-world defaults and do not change geometry, collisions, or gameplay.
- Current controls provide fixed day/night choices and the existing Testing Mode weather selector, not a new time/weather editor.
- The 320 m island is a visual and functional fixture. Its performance is not representative of the full game world.
- Low selects actual 512 px variants for the approved pilot maps; procedural production-world maps are not yet variant-managed.

## QA evidence

Run `npm run test:development-island` with the development server available. A visible browser is used on this Mac because headless SwiftShader closed before the game bridge loaded:

```sh
TIDELAND_QA_HEADED=1 npm run test:development-island
```

The latest local run passed in headed Chrome 158 using `ANGLE Metal Renderer: Apple M5`, at a 1920 × 1080 viewport and DPR 1. It checked the fixed identity/markers, six zone teleports, daylight/night/weather, four preset mappings, exact downloaded image dimensions and network URLs, candidate visibility and renderer texture disposal, expected failure fallback, blocked manual save, byte-identical save/settings storage, reset/reload exit, and zero unexpected browser console/page errors. It additionally delayed candidate requests to exercise rapid material switching and reset during an asynchronous load; stale loads did not replace the current material or retain candidate maps. The browser test captured overview, zones, night water, preset controls and 16 matched original/candidate material screenshots (two materials × four quality choices × two views). The A/B contact sheet is `test-results/development-island/material-ab-comparison.png`. All PNGs and `material-performance.json` are local, ignored test artifacts under `test-results/development-island/`; they are not release screenshots until owner-reviewed and copied with provenance.

The latest material QA FPS values are short-run animation-frame intervals on the small fixture (32.5–44.4 FPS, 37.56 arithmetic average across eight capture points), not GPU frametime and not representative of the full world. The QA paused simulation during the material matrix and asserted camera position, rotation, FOV, time, and weather were identical for each A/B pair. It held the Low preset/render scale and 2× anisotropy constant while comparing texture resolutions. The estimated decoded memory was 4 MiB / 16 MiB / 64 MiB per three-map set at 512 / 1024 / 2048 px; these are estimates, not measured VRAM.

Unit coverage is in `tests/developmentIsland.test.ts`; the browser isolation flow is `scripts/development-island-qa.mjs`.

## F3 mouse and Pointer Lock behavior

F3 opens the Testing Mode / Development Island panel as a mouse-accessible overlay. If gameplay currently owns Pointer Lock, opening the panel releases it intentionally and keeps the current game screen active. Panel clicks are not forwarded to gameplay input, and the first canvas click after closing the panel only requests Pointer Lock; it does not use or attack with the held item. Browser QA checks the gameplay mouse-action counter as well as `leftDown` to detect accidental attacks. `npm run test:development-island` logs the pointer-lock state and `elementsFromPoint()` stack at the real launch button before its normal mouse click. A browser that rejects Pointer Lock reports the browser error and marks only the lock re-acquisition check as skipped; hit testing, panel interaction, no-pause and no-gameplay-click assertions still run.

The Development Island and material asset browser checks run once in the `world` member of the browser-save CI matrix. CI sets `TIDELAND_REQUIRE_POINTER_LOCK=1`, so failure to acquire or restore Pointer Lock fails that regression check and prints the recorded browser error and hit stack. `testing-mode-qa.mjs` continues to run in both `world` and `save` scopes, preserving their separate existing coverage.

## Approved material A/B prototype

The Hub has matched no-collider sample meshes for the original and candidate soil and rock. Use F3 → Testing Mode → Launch Development Island, then the **Test Material**, **View**, and **Texture Variant** controls. Candidate mode loads only the selected 512, 1024, or 2048 px files and reports decoded dimensions, map count, estimated memory, anisotropy, and recent RAF FPS/frame interval. Original mode releases candidate maps and restores the original material. Texture Quality and Model Quality can also be edited in Graphics Settings; changes are temporary while Testing Mode is dirty.

The preview meshes share geometry per A/B pair and use the actual Development Island scene renderer, weather, lighting and camera. They are visual test fixtures only; they add no physics or gameplay changes. The two approved sources, processing details, per-file hashes and sizes are in [APPROVED-DEVELOPMENT-MATERIALS.md](APPROVED-DEVELOPMENT-MATERIALS.md). `npm run test:development-material-assets` validates all shipped variant files, and `npm run test:development-island` verifies direct network selection, actual image dimensions, preset mapping, fallback, resource release, and save/settings isolation. The QA script captures actual local game images in `test-results/development-island/`; those artifacts are not committed.

## Future material promotion contract

Owner selects an exact asset ID → verify license and file hashes → evaluate it on this island with the shared production material path at Low and higher presets → owner visual/technical approval → integrate the same asset/material path into the normal world → validate full-world seeds, saves, performance, collisions and LOD → final owner approval. Do not create a fake candidate variant or promote a material because it only looks good on the fixture.

## Next implementation dependency

See [Graphics Settings 3.0](GRAPHICS-SETTINGS-3.md) for implemented independent texture/model settings and the current Development Island material-variant scope. Owner visual acceptance and any production-world promotion remain separate decisions.

## Permanent main-menu entry (owner-approved requirement, implementation pending)

From v0.17.0 onward the main menu must expose a dedicated Development Island / Vývojový ostrov entry in all supported languages and graphics presets. It launches the existing deterministic island directly through the normal loading flow with a null save slot and sticky testing guard set before any mutation. No ordinary-world creation, save picker, or F3 prerequisite. Keep the existing F3 launch and Testing Mode paths functional; do not introduce a second fixture implementation. Exit / Reload returns to the main menu and resets temporary settings. Cover direct menu launch, reset, normal exit, failed load, unchanged seeded test-slot/settings bytes and existing F3/Pointer Lock behavior in browser QA. Keep the entry visible and accessible at supported desktop resolutions. Do not edit historical tags or releases. CI #203 at `73754ad4ecc4d7e4eb5e0e46586ec1ccfc44aed4` passed the existing World/Save/Interface and validation gates, including the Linux Pointer Lock and eight material/preset upload checks; archive was skipped. This evidence predates the new main-menu feature and does not verify it.
