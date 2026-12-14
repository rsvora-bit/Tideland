# 06 — Existing world models, structures and props inventory

Status: REVIEW REQUIRED — inventory and compatibility evidence complete; no new model assets integrated because the remaining prop source packages are catalog-only and not approved for integration.

- Started: 2026-12-12 08:40 CET
- Completed: 2026-12-12 08:45 CET
- Starting SHA: `c3a80c1c0d857c794f2822a59561a31a5da21cbf`
- Result/source SHA: `c3a80c1c0d857c794f2822a59561a31a5da21cbf`

## Current model inventory

Repository inspection finds 31 authored GLB models under `public/assets/world/`, with 31 corresponding collision proxy JSON files. The world asset verifier confirms all models have three LOD groups (LOD0–LOD2), all files are under 512 KiB, and the rock family has explicit, validated triangle totals. Models are used by existing Environment/WorldSurvival systems and remain part of the current content.

| Family | Current authored IDs | Existing use and technical limits |
| --- | --- | --- |
| Rocks / cliffs (15) | `coastal_boulder_a`, `large_boulder_a/b/c`, `medium_rock_a/b/c`, `small_rock_a/b/c`, `coastal_rock`, `alpine_rock`, `cliff_slab_a/b`, `broken_stone` | Instanced outcrops, cliffs, coast pebbles, resource-node display rocks and broken-stone debris. Separate collision-proxy records exist. CP28 checks placement/collision parity. Rock LOD0/1/2 totals vary from 65–960 triangles per model; exact totals are in the asset verifier output. |
| Trees (10) | `broadleaf_a/b/c`, `conifer_a/b/c`, `alpine_conifer`, `marsh_tree`, `coastal_tree`, `palm_tree_a` | Instanced trunk/canopy visuals mapped to existing tree species, IDs and harvesting systems. All have separate collision proxies. Existing three LODs are selected through model quality. |
| Coast / wreck / props (6) | `driftwood_a`, `salvage_crate_a`, `shipwreck_hull_a`, `shipwreck_hull_b`, `wreck_section_a`, `coastal_drum_a` | Existing shoreline driftwood and WorldSurvival shipwreck/salvage visual elements. Collision proxy files are present for all six. They are not new gameplay items or inventory integrations. |
| Built construction | Existing foundation, wall, doorway, roof and other building-piece geometry assembled in code | These are gameplay construction pieces, not external GLBs. Preserve snapping, piece IDs, persistence, inventory requirements and colliders. The Development Island fixture contains four original renderable pieces. |

### UV, PBR and LOD observations

A structural scan of all 31 GLB JSON payloads confirms position, normal and UV0 attributes and LOD0–LOD2 groups. None embeds texture images or explicit tangent attributes. Current visual treatment therefore depends on existing in-engine material/vertex-color/shader paths. Future normal-map work must validate tangent-space behavior and preserve each asset's current UVs; do not infer that a texture-ready PBR setup is already present merely because UVs exist. Alpha-cutout leaf-card assets need separate source review: the current generated tree canopies are not imported alpha foliage assets.

The 15 model IDs listed in `docs/asset-selection-v0.17.json` are separate possible asset candidates, not 15 integrated replacements. Their `phase2Processing` state is catalog-only/source-package-deferred except the fern_02 pilot. The barrel/crate/jerrycan candidates remain unintegrated, and their inventory, pickup, crafting, collision or gameplay semantics must not be changed by an art-only import. No files were fetched for these candidates.

## Commands and results

- `npm run test:assets:world` — PASS at current CP32 code SHA: 31 GLBs, 31 collision proxy records, LOD0/1/2, all under 512 KiB. Rock triangle totals verified: `coastal_boulder_a` 80/50/26; small rocks 66–67/41–42/20–21; medium rocks 65–73/37–46/20–25; large boulders 265–756/119–176/64–87; coastal/alpine rocks 68–69/41–43/21–22; cliffs 92–99/51–63/29–32; broken stone 73/45/21.
- Direct GLB JSON scan — PASS as an inventory operation: all 31 have UV0 and normals, 0 explicit tangent attributes and 0 embedded images. This scan does not claim geometric visual acceptance.

## Changes and evidence

No production model, collision, gameplay, save or external asset changed. This report only records the current checked-in inventory and its constraints. Related exact source identifiers and approval scope remain in [the asset selection register](../../../../ASSET-SELECTION.md) and [the v0.17 catalog](../../../../ASSET-CATALOG.md).

## Next step

For built props, first select a specific already-registered source and record license/author plus fit against the corresponding existing gameplay object. Keep it on the Development Island until pickup, scale, UV/texture, collision and interaction parity pass and Roman reviews it. Do not start a prop family by downloading all 16 catalog model candidates.
