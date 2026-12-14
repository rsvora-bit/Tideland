# Spatial vegetation batching and distance LOD proposal

Status: design proposal only; no rendering/gameplay code changed. Baseline reviewed at `b16391b570eecd469792e26c997ab3c4788fa555`.

## Current shape and likely costs

`Environment` constructs world vegetation as chunked grass `InstancedMesh` objects and instanced tree batches. Grass is already spatially partitioned for coverage lookups (`vegetationSpatial.ts`); that partition is a useful starting point, but it does not by itself prove that renderer draw calls or per-frame CPU work are minimized. Several development-island asset-preview paths also create separate original and candidate instanced meshes for each LOD and placement set. Those are diagnostic paths and should not be confused with the production world path.

Before tuning, collect a profile from a representative gameplay route. Candidate cost centers to measure (not yet confirmed bottlenecks) are per-frame visibility/LOD traversal, matrix uploads when visibility changes, transparent alpha-cutout overdraw and shadow passes for grass/tree crowns, and the number of unique mesh/material batches across biome boundaries. Avoid optimizing from `InstancedMesh` counts alone: instancing reduces object submission overhead, but does not reduce triangles, fragment shading, shadow-map work, or visibility scans.

## Proposed architecture

1. Keep deterministic world generation authoritative. Generate immutable vegetation records with the existing seed, order, stable entity ID, transform, species, biome, and collision/felling metadata. Spatial render buckets are derived indexes over those records; they must never generate or delete gameplay entities.
2. Partition visual instances into fixed world-space tiles (initial experiment: 32–64 m square, aligned to terrain chunks) and compatible render batches keyed by species/geometry/LOD/material/shadow policy. Choose the tile size using measured draw-call and culling costs, not by assumption. Keep grass and tree batches separate where geometry, wind, alpha, or shadow policies differ.
3. Keep stable tree IDs and simulation entities outside render slots. Maintain `treeId -> tile/batch/instance-slot` mappings. Felling, regrowth, and save restoration update the logical tree first, then mark the owning batch dirty. Slot compaction must update every mapping atomically; alternatively retain tombstone slots if compacting causes avoidable churn.
4. Add camera-distance LOD with per-instance or tile visibility lists. Use conservative bounds and hysteresis: each entity retains its current level until it crosses a distinct exit threshold (for example, LOD0→LOD1 at 42 m and LOD1→LOD0 at 36 m); repeat with separately tuned thresholds for farther transitions. These numbers are starting points only and require visual/performance evaluation. Add a minimum dwell/cooldown only if rapid camera oscillation still causes churn.
5. Select LOD based on projected size plus distance where practical, with a hard distance fallback for consistent behavior. Frustum-cull tiles first, then evaluate instances within visible tiles. Use squared distances and update only dirty/moved tiles. Keep shadow LOD and main-camera LOD policies explicit; near gameplay trees may need reliable shadow silhouettes while far vegetation can omit shadow casting.
6. Preserve foliage alpha coverage and material identity across LODs. Every cutout LOD must keep the authored UV/material mapping and mip-safe alpha test/coverage. Cross-fade is optional and should be avoided for cutout foliage unless the renderer supports a measured, artifact-free dither strategy; a simple hysteretic swap is safer initially.
7. Integrate structure coverage with logical world-space footprints, not transient render slots. A foundation/station hides grass instances in intersected tiles through stable grass IDs/slot indirection. Removing one coverage owner restores an instance only when no other owner remains, as the current reference-counted `GrassCoverage` behavior requires. Tile rebuilds must reapply active coverage without changing original matrices or coverage ownership.
8. Treat collision and interaction independently from visual LOD. Tree collision bodies, hit targets, harvesting and felling stay attached to the stable gameplay entity and remain available at all visual LODs. A tree leaving visual range is not removed from simulation, and a visual impostor never becomes a collider.
9. Give each tile/batch explicit ownership and disposal. Release replaced geometries, materials, GPU buffers, visibility arrays, and lookup maps when a world is unloaded or a preview mode is replaced. Avoid retaining old `InstancedMesh` references through debug/LOD registries.

## Implementation sequence

1. Instrument existing production vegetation: per-species instance counts, tile counts, render calls, triangles, visible/cull counts, CPU time in visibility/update code, GPU frame time where timer queries are supported, and memory estimates from geometry/texture bytes. Capture a fixed-seed gameplay route and reference images first.
2. Add a deterministic spatial index as a derived view over existing records. Unit-test that enumerating all tiles returns exactly the same ordered stable IDs and transforms as the pre-index world.
3. Batch only one low-risk category/species at a time behind an opt-in QA flag. Compare visual output and costs with the original path, including coverage, density presets, shadow settings, and world reload.
4. Add hysteretic LOD for non-colliding ground cover first, then trees. Keep the existing renderer path as fallback until parity and stability checks pass.
5. Remove fallback only after repeatable multi-seed testing and save/load/felling compatibility pass. Do not change save schema unless a separate migration is designed and approved; the preferred design persists no render-batch or LOD state.

## Required tests and acceptance gates

- Determinism: for established seeds, generated gameplay IDs, transforms, ordering, and world revision are unchanged by enabling the renderer index/batching option.
- Coverage: overlapping foundations/stations, moving or rotating structures, demolition, density changes, and tile boundaries restore the exact original grass instances.
- Trees: fell trees in every LOD, reload a world with felled/regrown trees, and confirm stable IDs, drops, collider/hit targets, and visuals; test trees crossing tile boundaries if movement is supported.
- LOD: sweep the camera slowly and rapidly around every threshold, including reverse direction, to verify no flicker or oscillation; test screen-edge/frustum behavior and changes in FOV/resolution.
- Visual: compare fixed-camera screenshots for silhouette, alpha coverage, wind response, material maps, shadows, terrain clipping, and biome transitions at representative near/mid/far distances.
- Performance: compare identical gameplay route, seed, weather/time, resolution, quality and VSync conditions, alternating Original/Candidate; report GPU and CPU metrics only when the collection source measures them directly. Include warm-ups and repeated samples.
- Lifecycle: repeatedly enter/leave worlds and toggle QA asset previews; inspect GPU/JS memory and references for monotonic growth.
- Compatibility: load existing saves without migration and verify no renderer-only state is serialized.

## Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Batch rebuild breaks stable tree IDs or harvest state | Keep gameplay IDs/entities authoritative; update indirection atomically and add deterministic identity tests. |
| LOD transition flicker | Separate enter/exit thresholds and test reversible camera sweeps; use a larger hysteresis band if needed. |
| Grass disappears or returns incorrectly under structures | Key coverage to stable grass identity or tile slot indirection; retain reference counting and test overlapping owners across tile rebuilds. |
| Alpha cutout/mipmap changes alter silhouette or overdraw | Preserve material/alpha settings per LOD; use screenshot and GPU-time comparisons before enabling. |
| Larger batches weaken culling and increase GPU work | Tune tile dimensions from measured calls, visible triangles, and GPU time; retain per-tile frustum culling. |
| CPU spikes from rebuilding batches | Dirty only affected tiles, coalesce updates, and avoid full-world matrix rewrites. |
| Resource leaks on reload | Centralize ownership/disposal and run repeated world lifecycle tests. |
| LOD culls visuals needed by gameplay | Keep colliders/interactions simulation-owned and independent of render visibility. |

No thresholds or performance gains are claimed until the instrumented implementation is measured on the target hardware.
