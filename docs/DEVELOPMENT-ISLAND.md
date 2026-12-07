# Tideland Development Island — reusable test environment

Design specification, not implemented. Proposed design for v0.17.0 and all future versions. Owner requested a permanent small test island.

## Architecture
- Extend existing Testing Mode with a named Development Island entry. Keep ordinary Testing Mode/world behavior available if feasible; inspect actual app lifecycle before changing controls.
- Use a deterministic authored layout with stable logical zone IDs, seed and camera-marker version. Proposed starting footprint approximately 256 × 256 m, adjust after auditing terrain scale. Record final dimensions/seed/coordinates in fixture manifest; do not hard-code unverified assumptions in production.
- Reuse real Three.js materials, terrain shader/blending, asset loader, physics, renderer, weather, lighting and graphics settings. Keep scene composition independent from normal procedural world generation. Never change existing seeds/layouts to make a test scene.
- Build one shared material/profile registry and approved asset manifest; baseline and candidate profiles are selected explicitly in sandbox. Normal game continues using current default until family promotion is approved.
- Development Island is not a normal generated map or a player save slot. Accessible in future versions via Testing Mode with resettable fixture. Keep development tools clearly marked, not available in normal gameplay.

## Permanent zones
| Stable zone ID | Fixture / purpose |
| --- | --- |
| terrain | Grass/dirt/mud/sand/snow swatches, sloped/blended natural terrain and repeated tiles; close and far camera markers |
| forest | Trees, bark, leaves/needles, bushes and grass; sparse and dense instances; wind, alpha cutout, culling and LOD |
| rock | Boulders, rock/soil transitions, cliff slope and test collision route |
| construction | Wood/metal/concrete samples, representative building pieces and props; scale, placement and colliders |
| hub | Spawn, material A/B controls, camera jump, weather/time and graphics controls, reset and exit |
| coast | Shoreline, shallow/deep water, wet sand, reflections/fog and day/night lighting |

Future optional fixture zones: weapons/combat targets, wildlife, building/physics, animations and UI/interaction regression. Add without renaming existing zone IDs or silently changing old camera fixtures; increment fixture version if measurements become incomparable.

## Controls and repeatability
- Original vs approved candidate material profile and individual family selection; reset to reference.
- Fixed camera stations with reproducible pose/FOV; optional free-walk and teleport between zones.
- Time/weather including clear, rain, fog, storm; graphics presets Low/Medium/High/Ultra as supported by existing settings; local overrides restored on exit.
- FPS/frame intervals, calls, triangles, texture count/memory estimates and loading durations; export evidence with source SHA, fixture version, seed, camera, selected asset IDs/hashes and hardware/backend. Reuse existing benchmark telemetry where appropriate; do not invalidate historical benchmark route IDs or publish fixture numbers as gameplay evidence.
- Screenshots are actual rendered output, with exact comparable camera and weather. Store review evidence outside generated production artifacts; preserve provenance in approved docs.
- Optional automated screenshot and regression route using existing browser QA; no need to run full historical QA for every asset preview.

## Save safety and lifecycle (hard gate)
- Dedicated in-memory session; normal five save slots, legacy keys and normal save schema untouched. No autosave, manual save, unload/visibility save, slot replacement/deletion or normal-world migration triggered by sandbox.
- Preserve and restore normal settings and state; if sandbox settings need persistence, use distinct namespace only. Do not silently persist sandbox changes to normal settings.
- Verify reset, exit, reload, failed launch, mode toggles and abnormal transitions; dispose textures, geometries, event handlers, physics objects and timers.
- Build on existing Testing Mode tests in scripts/testing-mode-qa.mjs (already checks save lock and unload guard). Extend tests to assert storage before/after, repeatability, marker existence, fallback, settings restore, disposal and normal game resumption. Never test with original owner saves.

## Promotion contract
For each asset family: exact selected ID → license and file hashes → sandbox-only A/B → owner visual approval → shared registry integration in normal world behind reversible profile → multi-seed/legacy-save and hardware QA → owner full-world acceptance → default promotion. Test scene must not diverge from production material code. Keep island as persistent QA fixture after release; do not remove it once v0.17.0 is completed.

## Definition of done
Permanent entry and deterministic reset work; six zones and marker manifest exist; same real game materials render baseline/candidate; controls work; all isolation/lifecycle tests pass; no normal saves/settings changed; actual screenshots/evidence captured; production integration separately validated.

## Source audit implementation constraints

See [source audit](WORLD-OVERHAUL-SOURCE-AUDIT.md). Current same-seed preview reuse must also check world kind; current applySettings persists normal settings, so a non-persisting runtime settings path is required. Keep sticky save isolation through reload or validated teardown. Reuse existing terrain/height texture and Atmosphere contracts rather than resizing normal IslandTerrain or changing saved revisions. Maintain current generated-tree UV/material batching contracts when introducing leaf maps.
