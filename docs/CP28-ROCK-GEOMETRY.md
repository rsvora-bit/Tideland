# CP28 — Rock & Terrain Geometry Overhaul

## Scope and boundaries

Implemented from `00e64c9b8ce5da96d8602b3cedac60b37d42ea4a` on the isolated branch `codex/v0.17-rock-geometry`. The work reshapes the existing original Tideland rock library only. It adds no external assets, does not promote `rock_01` into ordinary-world materials, and does not change world seeds, resource IDs, positions, save data, or R1–R3 rendering profiles.

## Geometry and asset pipeline

- Re-authored all 15 rock, boulder, cliff, harvestable-stone and debris GLBs using the existing Blender generator.
- Added irregular shoulders, an eased/flattened ground-facing ring, deterministic shape variation, and smooth lighting normals for loose stones. Cliff faces retain planar stratification and receive UVs.
- Generated authored LOD0/LOD1/LOD2 for every variant. Rock reduction ratios retain a readable LOD2 instead of collapsing cliffs and debris to a handful of faces.
- Preserved each cliff's established authoring/collision envelope exactly. `cliff_slab_a` remains centered at `[-0.2308, 1.967, -0.0506]` with half extents `[2.6826, 2.1765, 0.9728]`; `cliff_slab_b` remains centered at `[0.0164, 1.8176, -0.0918]` with half extents `[3.4398, 2.0668, 1.3379]`.
- Outcrop and harvestable-rock render LODs are fitted to their original local geometry bounds; the corresponding existing instance matrices and resource colliders are not modified by the visual swap. Cliff colliders are built from the full three-LOD envelope at integration and remain unchanged during model-quality switches.
- The approved `rock_01` remains an opt-in Development Island material. Existing Original/Candidate selection still compares the real island models; no normal-world material defaults changed.

### Triangle counts per asset (LOD0 / LOD1 / LOD2)

| Assets | Triangles |
| --- | ---: |
| `coastal_boulder_a`, `small_rock_a/b/c`, `medium_rock_a/b/c`, `coastal_rock`, `alpine_rock`, `broken_stone` | 80 / 50 / 26 |
| `large_boulder_a/b/c` | 320 / 204 / 108 |
| `cliff_slab_a/b` | 156 / 98 / 52 |

All 15 models have UVs and normals at all three LODs. They remain in the existing asset catalog and below its 512 KiB per-model limit.

## Verification

- `npm ci`: PASS with Node.js 22.21.1 / npm 10.9.4. The workspace's default npm 12 initially rejected optional Sharp entries in the existing lockfile; using the CI-era Node 22 toolchain installed without changing the lockfile.
- `npm test`: PASS — 649 tests in 70 files.
- `npm run build`: PASS (existing Vite warning: the main minified JS chunk exceeds 500 KiB).
- `npm run test:assets:world`: PASS — 31 GLBs, 31 proxy records, all LOD checks; all rock triangle counts above.
- `npm run test:rock-collision`: PASS — player blocked by all four sides of five authored outcrop variants, a cliff slab and all four resource-node types; cliff collider snapshots remained stable across Low/Medium/High/Ultra model-quality settings.
- `npm run test:development-island` (`scope=all`, headed production preview): PASS — all six zones, material Original/Candidate and resolution checks, actual-surface A/B, save/settings isolation, reset/exit and R1/R2/R3 checks; no console/page errors.

The headed browser reported `ANGLE (Apple, ANGLE Metal Renderer: Apple M5)` in Chrome 158 at 1920×1080, DPR 1. This is functional and visual QA on the available Mac hardware, not an RTX 5060 comparison or a representative whole-game performance benchmark. The QA runner could not acquire Pointer Lock in its launched document (`WrongDocumentError`), so its Pointer Lock acquisition/release subchecks were skipped; actual panel hit testing and normal button clicks passed.

## Screenshot evidence

Actual screenshots were captured from the headed production build. They remain in the local, ignored test-results directory and are not embedded in source history:

`test-results/cp28-development-island/`

- `contact-sheet.png` — labeled overview and captured scenes.
- `00-island-overview.png` — distant island view.
- `01-hub.png` … `06-coast.png` — six test zones.
- `12-real-rock-original.png` and `12-real-rock-candidate-ultra.png` — matched real-rock A/B.
- `13-real-ground-original.png` and `13-real-ground-candidate-ultra.png` — matched terrain A/B.
- `18-real-rock-low.png` and `19-real-rock-ultra.png` — full Low/Ultra settings.
- `capture-manifest.json` and `material-performance.json` — capture conditions and diagnostic snapshots.

The close rock comparison includes the base resting against the sampled slope; the separate overview and zone captures show its distant silhouette and scale. The displayed FPS values are momentary animation-frame intervals and must not be interpreted as GPU timings or benchmark scores.

## Limitations and next review

- The rock UV repeat still follows local geometry scale, so large instance scaling changes the apparent physical texture size. A later scale-aware mapping pilot should address this before broader material approval.
- Screenshots are local ignored artifacts; retain/copy them separately when reviewing this branch on another machine.
- Owner visual review remains required before any asset family or material is approved for further rollout. The render-profile data and public version remain unchanged.
