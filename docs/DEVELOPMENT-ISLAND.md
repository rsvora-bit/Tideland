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

From a loaded world, press **F3**, enable Testing Mode if needed, then select **Launch Development Island**. Testing Mode's existing **Launch Test World** remains available.

- Use the numbered map buttons to teleport to a zone. Camera yaw and pitch are calculated from each fixed view point and focus target. Construction uses a separate view position so the player does not spawn inside the sample building.
- Zone marker plinths are compact and offset 3.1 m from each landing point. Large pads overlapped uneven terrain and caused a black near-camera polygon at the Coast landing; the smaller raised marker and post remove that overlap while retaining visible zone markers.
- Day and night controls modify only the temporary simulation.
- Cycle Graphics Preset applies the game's real Low, Medium, High and Ultra settings at runtime.
- Reset rebuilds the same seed and fixture; Exit / Reload returns to the menu and clears the sticky test-session lock.
- Existing Testing Mode tools remain available, including weather and F3 performance telemetry.

The Low preset applies the current actual game configuration: render scale 0.70, no shadows or post-processing, reduced foliage density/distance, and Low water/weather quality. Changes made on the island are not written to the user's normal settings.

**Texture-resolution note:** the current settings system has no texture-resolution preset. Low reduces render resolution and selected rendering features; it does not downsample material maps. Selected future textures must be reviewed at Low as well as higher presets. If the owner wants Low to use smaller source maps or a capped texture size, add and benchmark that as a separate graphics-setting change before integrating high-resolution candidates. Keep the approved high-quality source maps so the other presets are not degraded.

## Save and settings safety

Development Island starts with a null save slot and the existing sticky `testingSessionDirty` guard. Manual and automatic game-save paths, beforeunload save behavior, normal save slots and existing localStorage keys remain protected. `GameApp.applySettings` now separates runtime application from persistence; settings changes during a testing session are not saved. Exit uses a full page reload so Testing Mode cannot be disabled while the session's save lock is still active.

Do not use owner player saves for QA. The browser test creates its own ordinary slot in an isolated temporary browser profile, snapshots localStorage, and verifies byte-for-byte equality after island entry, preset changes, reset and reload.

## Current scope and known limits

- The six existing zones and repeatable camera views are in place, with four original wooden construction pieces.
- There is no material A/B profile or external candidate asset. No external asset was searched for, downloaded or integrated; the owner selects IDs and licenses later.
- Current controls provide fixed day/night choices and the existing Testing Mode weather selector, not a new time/weather editor.
- The 320 m island is a visual and functional fixture. Its performance is not representative of the full game world.
- Low preset currently does not change texture-map dimensions, as explained above.

## QA evidence

Run `npm run test:development-island` with the development server available. A visible browser is used on this Mac because headless SwiftShader closed before the game bridge loaded:

```sh
TIDELAND_QA_HEADED=1 npm run test:development-island
```

The script captures actual gameplay at 1920 × 1080 under `test-results/development-island/`: overview, hub, terrain, forest, rock, construction, coast, a night-water comparison and Low preset. It checks deterministic identity/markers, all zone teleports, real time/weather/preset controls, blocked manual save, storage immutability, fixture reset, reload exit and browser console errors. The night comparison uses the game's real dark deep-water response; the daytime Low capture returns to daylight and clear weather. Screenshot captures are local test artifacts and are not release screenshots until reviewed and copied with provenance.

Unit coverage is in `tests/developmentIsland.test.ts`; the browser isolation flow is `scripts/development-island-qa.mjs`.

## Future material promotion contract

Owner selects an exact asset ID → verify license and file hashes → evaluate it on this island with the shared production material path at Low and higher presets → owner visual/technical approval → integrate the same asset/material path into the normal world → validate full-world seeds, saves, performance, collisions and LOD → final owner approval. Do not create a fake candidate variant or promote a material because it only looks good on the fixture.

## Next implementation dependency

See [Graphics Settings 3.0](GRAPHICS-SETTINGS-3.md) for actual preset-dependent material map variants and independent filtering. It is a design, not an implemented feature. Before the first approved material pilot, add automated island QA with stronger camera/exit/failure assertions and validate shared profile switching without settings writes.
