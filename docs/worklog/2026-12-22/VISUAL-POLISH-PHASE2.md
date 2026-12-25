# v0.19.0 — final visual polish and phase 2

Working log of `transfer/claude-v019-final-integration`. Every number comes from a run recorded here; no CI or RTX run is claimed.

## Asset provenance

| Runtime asset | Source | How it is made | Licence |
| --- | --- | --- | --- |
| `public/assets/world-art/models-v5/ore_{stone,metal,sulfur,hqmetal}.glb` | `tools/world-art/build_ores_v5.py` (Blender 5.2.2) | `Blender -b --factory-startup -P tools/world-art/build_ores_v5.py -- <outDir>`; three shapes per kind, three detail levels, fixed seeds | original project work, no external source |
| driftwood, stranded branches, fallen trunks | `src/rendering/woodVisuals.ts` | built in code from fixed seeds; bark uses the existing v4 bark texture | original project work |
| `models-v5/site_*.glb` (eight locations) | `tools/world-art/build_sites_v5.py` (Blender 5.2.2) | three detail levels, solids from the same model, fixed seeds | original project work |
| `models-v5/site_8.glb` to `site_14.glb` (seven abandoned places, world revision 8, 2026-12-24) | `tools/world-art/build_outposts_v6.py` (Blender 5.2.2) | three detail levels, solids from the same model, fixed seeds | original project work |
| `models-v5` packed stations (eleven) | `tools/world-art/build_kits_v5.py` (Blender 5.2.2) | one model per station | original project work |
| `models-v5/{islandHare,islandFox,mountainGoat,brownBear}.glb` | `tools/world-art/build_animals_v5.py` (Blender 5.2.2) | rig, animations and three detail levels; build notes in `assets-qa/env-art/models-v5` | original project work |
| `public/assets/world-art/ktx2` (46 files, 10,106,103 B) | `tools/world-art/publish-ktx2.mjs` | published from the already encoded set in `assets-qa/env-art/ktx2`; the WebP files stay as fallback | same licence as each source texture |
| berry clusters | `src/rendering/berryVisuals.ts` | built in code on the existing bush | original project work |

`models-v4/ore_*.glb` stay in the repository unchanged.

## C. Resources and collisions

- Ores continue 0.7 m below ground, lean with the slope and sink until their outline meets the soil. The collider follows the drawn shape at every mining stage.
- Mining cuts are measured on the rock itself. The new unit test found that measuring them on the bounding box left some rocks unchanged after the first stage.
- Wood pickups, stranded branches and fallen trunks share one bark material with growth rings on the breaks and have three detail levels.
- Seen by the new parity check: an ore placed by v0.16 keeps its id, kind and place; only its shape is new (centre at most 0.35 m from the old one, seeds 731942 and 314159).

## A. Benchmarks

- Quick no longer runs behind the menu, and Cinematic no longer shows a black TRANSITION screen: places change with a cross-fade of the real scene. Time and weather change only between measured scenes, so runs stay comparable.
- Route 4.0.0, `quick v2` and `cinematic v3`. Earlier results are not comparable.
- Results show six places with picture, average, slowest 1 % and a frame-time curve; invalid runs still say INVALID and why.

## B. Menu and loading

- The menu is a live view of the island: moving water, wind, clouds, slowly changing time and weather. It is capped at the display rate and its renderer work ends when a game starts.
- Loading shows an animated picture of the island from its own worker before the renderer exists. The worker ends with loading.

## D. Main island, world revision 7

- New landforms with exact collisions (arches, sea stacks, crags, ledges, uprooted trees), small hills, denser woods by biome (2,900 trees instead of 1,500 on seed 731942), undergrowth by biome, twelve blended ground materials, roads that follow the ground and stop before water.
- Only new worlds get this. Worlds up to revision 6 keep their terrain, trees, locations and ids.
- Cliff slabs come only in groups of at least three.
- Animals keep out of solid rock. The screenshots had shown a deer standing inside a boulder: placement did not know the new rocks.

## E. Phase 2

1. **Eight locations** have their own model, materials, collisions and three detail levels in new worlds.
2. **KTX2** for ground, wood, metal and shared world textures. Ground arrays 20,971,520 → 5,243,520 B on the graphics card. Downloads at start 8.2 → 10.1 MB, requests 89 → 43, menu ready 3,767 → 3,832 ms, no load failures. Quality of the ground colour: PSNR 31.7. Decoder workers end after six idle seconds.
3. **Eleven packed stations** have their own model.
4. **Wildlife:** hare, fox, mountain goat (all generation 5 worlds) and brown bear (new worlds only), by biome. Seed 731942: 3 boars, 7 wolves, 5 scavengers, 2 deer, 9 hares, 5 foxes, 9 goats, 2 bears.
5. **Effects:** rain with depth, wet ground, standing water and wheel ruts, sky mirror on wet surfaces, grass that yields to the player. The mirror shows the sky and a dark skyline, not nearby objects.
6. **GameApp** split: benchmark, ranged combat and test mode moved out (1,411 → 1,173 lines), covered by `tests/unit/app/game-parts.test.ts`.

## F. Graphics profiles

Apple M5, 1920×1080, without the display limit, forest / meadow / location in clear weather:

| Profile | FPS | Draw calls | Triangles | Storm FPS |
| --- | --- | --- | --- | --- |
| Low | 221 / 171 / 296 | 183–287 | 0.9–1.0 M | 215 / 162 / 259 |
| Medium | 182 / 144 / 204 | 270–375 | 1.4–1.7 M | 177 / 143 / 200 |
| High | 128 / 105 / 123 | 328–442 | 1.95–2.3 M | 124 / 104 / 122 |
| Ultra | 90 / 78 / 80 | 381–495 | 4.0–4.4 M | 87 / 77 / 78 |

**Proposed budgets, waiting for Roman's approval.** They come from the values above with some room; nothing in the checks was relaxed.

| Profile | Draw calls | Triangles | M5 FPS without limit |
| --- | --- | --- | --- |
| Low | ≤ 350 | ≤ 1.3 M | ≥ 140 |
| Medium | ≤ 450 | ≤ 2.1 M | ≥ 120 |
| High | ≤ 550 | ≤ 2.9 M | ≥ 90 |
| Ultra | ≤ 620 | ≤ 5.5 M | ≥ 65 |

For High the old GPU limit is p95 ≤ 12.5 ms in `m5-startup-benchmark.mjs`; 14.5 ms is proposed (see below). Update: Roman approved 14.5 ms as a preliminary limit for High on M5 only, see the [M5 budget](../../performance/CP02-M5-PERFORMANCE-BUDGET.md). The table above is still a proposal. RTX budgets need a run on Roman's computer.

## H. Validation

Local Apple M5 runs. No CI and no RTX run was made for this candidate.

| Check | Result |
| --- | --- |
| Quick, production build | valid, 60.0 average, 59.5 slowest 1 %, longest 17 ms; world visible in all 98 looks |
| Cinematic, production build | valid, 60.0 average, 58.0 slowest 1 %, longest 33 ms; world visible in all 159 looks |
| `m5-startup-benchmark.mjs`, High, 720 frames | cold 17/17; warm 16/17 twice: GPU p95 13.08 and 13.78 ms is **over the old 12.5 ms limit** |
| the same runs | menu 4,614 / 4,986 / 5,238 ms, game start 14–20 ms, 459 draw calls, 2,214,181 triangles, 174–181 FPS without limit |
| scene textures (estimate) | 19,878,920 B, before 33,444,280 B |
| v0.16 world opened in this build | nodes, rocks and cliffs identical apart from the seated height, seeds 731942 and 314159 |
| texture leak over created worlds | one per world before the fix, none after |

The default 480 frames give 29 GPU samples where the check wants 30, so 720 frames were measured.

### Changed checks, please review

- Revision 6 → 7 and its counts: `world-art.test.ts`, `world-art-qa`, `terrain-tiling-qa`, `world-overhaul-qa`, `highland-relay-qa`, `tidal-pier-qa`, `tree-culling-qa` (1,500 → 2,900 trees; its old wreck assertions are replaced by the eight location models).
- `tidal-pier-collision-qa` and `shipwreck-collision-qa` open a revision 6 world, where those models remain. New locations: `landmark-sites-qa`.
- `rock-collision-qa` walks to ores with gravity. Without it the player floated 0.45 m above a downhill slope and stepped onto the rock from above.
- `cp28-legacy-rock-parity-qa` opens a save written by v0.16 and allows a new ore shape; ids, kinds and places stay exact.
- `wildlife-los-qa` uses a fixed seed: some random islands have no wolf.
- `benchmark-qa` expects the new benchmark versions. Ultra tree distances in the two vegetation tests follow the new profile. `environment-visuals.test.ts` finds the rain by its new name. `world-art-catalog.test.ts` covers the four original species. `ui-v19-sources.ts` lists the three modules split from GameApp.

## Known limits

- A regular ripple pattern shows on the sea from great height.
- 9 of 198 ores, all lower than 0.9 m, can be stepped over from some sides on seed 731942.
- Existing worlds keep their old locations and have no bears.
- The KTX2 encoder is not on this computer, so textures without an encoded version (among them the 1024 px Ultra ground) stay WebP.
- The production folder has 648 MB, mostly the Development Island library that was there before. A player downloads about 10 MB at start.
- `world-art-qa` still needs the missing fixture `v090-save.json`; the Development Island scopes `world` and `vegetation` fail as before this work.
- `world-events-qa` reported one browser console error while three suites ran at once and passed on the repeat; the message was not captured.
- Roman's screenshots of this playtest were not available here; everything was reproduced from the description.
