# Material and model inventory — v0.17.0 candidate

This inventory documents the existing renderer/model paths and the selected v0.17.0 candidate set. The `rock_01` and `Ground085` rows describe the first two-material pilot; the current verified batch and its stricter owner-review boundary are summarized at the end. No row grants approval to promote a candidate into ordinary worlds.

## Runtime material families

| Surface family | Implementation / usage | Mapping and quality constraints |
| --- | --- | --- |
| Terrain: grass, dry ground, sand, dirt/mud, snow | `src/world/materials.ts` terrain material and its blended terrain shader; one island terrain mesh. Revision 6 adds procedural color/detail maps and a shared wetness uniform. | Procedural blended layers do not currently use the candidate material cache. The Development Island Ground085 test surface is a 16 × 16 m conforming patch sampled from the fixture's real terrain height function at (-46, -58); UVs use two world metres per repeat and a feathered edge. |
| Original rock and mineral | `stoneMaterial`, `rockMaterialStyle`, `rockSurfaceMaps`; used by instanced outcrops, cliffs, pebbles and resource nodes. Revision 6 instances use vertex tint and weather response. | Procedural rock UVs are generated from local position and normals. They are usable for PBR maps but are not an authored unwrap. Per-instance scale is not encoded in UVs, so apparent texel scale varies with the size of an instance. Keep the approved rock map in the island pilot until a scale-aware triplanar or UV path is designed. The Development Island marker uses its own non-instanced PBR profile. |
| Approved `rock_01` candidate | `MaterialVariantCache` loads only the selected 512/1024/2048 WebP albedo, OpenGL normal and roughness maps. Candidate material is applied to UV-bearing Development Island rock/cliff/pebble/resource meshes only. | Albedo is sRGB; normal and roughness are linear. Mipmaps and supported anisotropy are enabled. The source lists 1.5 m width; a 4/3 repeat is the fixture's nominal mapping for about 2 m of local geometry. Instanced scale still limits exact physical consistency. |
| Approved `Ground085` candidate | Same cache/material factory; shown on a terrain-conforming patch of actual Development Island terrain and the Hub comparison sample. | Source has no verified physical width in the project catalog. The test patch explicitly uses 2 m per UV repeat. Its geometry follows fixture terrain height and keeps the original terrain and collision mesh intact. Candidate uses the existing rain/wetness response. |
| Bark and wood | `treeBarkMaterial`, `woodMaterial`, `woodSurfaceMaps`; tree trunks, driftwood, structure and station surface families. | Bark and timber need directional UV alignment. Keep the existing weather response when profiling replacements. |
| Foliage and ground cover | Foliage texture/material factories plus `MeshLambertMaterial` or `MeshStandardMaterial` instance batches; some generated leaf masses and grass use procedural textures and vertex colors. | Several generated foliage batches intentionally delete UVs and depend on vertex colors/wind shader inputs. A texture swap alone cannot improve their leaf-card silhouette, canopy density, or low-poly branching. |
| Metal and mineral resources | Surface-family materials for metal, sulfur, high-grade metal and station/prop GLBs. | Keep base metalness, roughness and normal channels distinct; generated resource tint must not be mistaken for an albedo texture. |

## Model catalog

The world catalog contains 31 original Tideland GLBs and 31 collision sidecars under `public/assets/world/`. The source audit and asset pipeline identify metre-scale models with named `LOD0`, `LOD1`, and `LOD2` groups; the verifier checks catalog/sidecar parity, model budgets and proxy identity. Existing procedural gameplay colliders are separate from render meshes. This is a repository-source inventory, not a claim that every model was rendered in the present browser capture.

| Family | Catalog IDs | Review notes for material work |
| --- | --- | --- |
| Rocks, cliffs and stone debris | `small_rock_a/b/c`, `medium_rock_a/b/c`, `large_boulder_a/b/c`, `coastal_rock`, `alpine_rock`, `coastal_boulder_a`, `cliff_slab_a/b`, `broken_stone` | GLB rock geometry has authored UVs; generated procedural rocks use position/normal-derived UVs. Texture detail cannot repair silhouette, facet count, undersides, contact gaps or proxy collider shape. `broken_stone` is debris geometry, not a replacement for a continuous cliff. |
| Trees | `broadleaf_a/b/c`, `conifer_a/b/c`, `alpine_conifer`, `marsh_tree`, `coastal_tree`, `palm_tree_a` | Trunk bark can use a directional material if UVs remain aligned. Canopy cards, branch silhouette, leaf density, wind response and LOD transitions are model/pipeline limits; they cannot be corrected by bark or leaf textures alone. |
| Wrecks | `shipwreck_hull_a/b`, `wreck_section_a` | Check metal/wood surface families and material slots. Existing placement and collision proxies remain independent. |
| Other world props | `salvage_crate_a`, `coastal_drum_a`, plus the prop/structure families built procedurally by game systems | Preserve material-slot boundaries and gameplay proxy identity. Procedural structures use `StructureRenderer`, not the GLB world catalog. |

## Pilot boundaries and QA targets

- The Original/Candidate selector changes actual Development Island rock meshes or the real-terrain Ground085 patch, as well as the small A/B comparison tiles.
- Original restores the original material references. Reset/dispose releases candidate maps; candidate geometry, collision shapes and normal-world worlds are not mutated.
- All candidate texture maps use repeat wrapping, generated mipmaps, linear minification/magnification and anisotropy clamped to device capability. Rock repeat is 4/3; Ground085 repeat is 1 on UVs measured at 2 m per repeat.
- The terrain test is a render overlay, not a new terrain, collider, gameplay surface or save object.
- Required visual QA: identical pose/FOV/daylight/weather/preset A/B pairs; dry and storm captures; Low versus Ultra; six-zone Ultra captures; markers and material dock. Browser frame timing is RAF timing, not GPU timing.
- The package remains isolated to `Environment(..., developmentIsland=true)`. No ordinary-world material defaults or public version metadata change.

## Future material selection gate

For the owner's target of roughly 75 unique material sets, keep the same record fields for each candidate: exact source ID, author and license, approved map channels, source/output hashes and sizes, physical scale, UV/tiling policy, Low/Medium/High/Ultra variants, normal orientation, wetness behavior, model/LOD coverage, hardware cost and screenshots. ChatGPT and the owner coordinate exact asset IDs before any additional external download.

## Mac batch status — 12 December 2026

The following supersedes only the historical two-material coverage statements above; it does not change any selection or production approval. The authoritative exact IDs and latest checks are in [`asset-selection-v0.17.json`](asset-selection-v0.17.json), enforced by `scripts/verify-development-materials.mjs` and `tests/development-material-manifest.test.ts`.

- Source-backed family output: 62 materials and 376 checked WebP variants across 14 family manifests. The two original pilots (`rock_01`, `Ground085`) additionally have 18 checked WebP variants and 18 registered KTX2 variants. Resolution, source/output SHA-256, channels and asset provenance are verified by the asset verifier; generated outputs are candidates, not visual approvals.
- Selection-row coverage: 79 of 81 registered material/model requests have a Development Island or isolated Test World candidate/pilot, including atlas-inspection-only cards for `LeafSet005`, `LeafSet023`, and `periwinkle_plant`. Two remain unintegrated/deferred: `pine_tree_01` and `fir_tree_01`. These are registry rows, not a count of unique runtime materials; material and model subtotals remain authoritative. All atlas cards retain verified provider UV layout, use provenance-recorded map channels with alpha-coverage mip chains, have no inferred physical scale, are not plant models, and are not assigned to foliage UVs. Periwinkle model use remains unapproved.
- Runtime selection: 61 profiles span rocks, terrain, bark, wood, masonry, metal and equipment. Original/Candidate remains reversible. The null-slot Test World preview exercises representative rock, bark, terrain, construction, equipment and water-foam paths together; the Development Island gallery covers the individual candidate profiles. Normal-world defaults remain original.
- Model selection: 14 of 16 selected models have an existing Development Island candidate runtime asset: eight vegetation candidates (including `fern_02` with alpha coverage and four LODs) and six static props. Official Poly Haven 1K GLTF metadata for `pine_tree_01` and `fir_tree_01` was freshly verified by provider MD5: the GLTFs reference single 948,849,556 B and 478,462,204 B binary buffers, contain about 17.18 M and 6.98 M source triangles, and declare no LOD extension. Only the small JSON descriptors were retrieved; large geometry buffers were not downloaded. Both remain deferred until a provider-bounded LOD or safe source reduction is available. No substitute assets are used.
- Explicit remaining blockers: `LeafSet005` and `LeafSet023` have zero provider physical dimensions and no owner scale override, so they remain atlas-inspection-only rather than tileable surface materials. `periwinkle_plant` has a verified atlas-inspection preview, but its model, UV assignment and world use remain unapproved. Retain original fallbacks for all three.
- LeafSet atlas-inspection output is separate from the tileable material registry. The 512/1024 lossless WebP maps preserve source aspect ratio; opacity is merged into albedo alpha. `scripts/verify-leaf-atlas-preview.mjs` verifies the generated output hashes, dimensions, and alpha channel.
- Existing geometry, resource IDs, gameplay colliders and ordinary-world material defaults are unchanged by this batch. The Test World candidate maps decorate the existing revision-6 biome terrain material and revert on preview exit.

Owner review is still required for matched visual quality and any ordinary-world promotion. Isolated Development Island/Test World validation is not final full-world acceptance.
