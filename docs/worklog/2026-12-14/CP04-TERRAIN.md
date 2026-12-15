# CP04 — Terrain tiling evaluation

Updated: 2026-12-14 (Europe/Prague)  
Branch: `dev/v0.18.0-living-world`  
Baseline code: CP03 local commit `b6e64408fb66d7a8fa4b59594d97408809d2d5c7`

## Scope and implementation

Following the official plan, this is a reversible evaluation of the existing render-only terrain tiling prototype. The Development server accepts `?qa-terrain-tiles=64`, `128`, or `256`; the old `?qa-terrain-tiles=1` remains a 64-cell alias. Unknown values, no parameter, and every non-development build select the original single mesh. No settings, saves, world generation, terrain heights, colliders, raycasts, or material layer logic were changed. Geometry tiles are copies for rendering only; the original geometry remains the source for physics and terrain queries.

The rendering snapshot now records the selected cell size alongside terrain mesh counts, frustum intersections and triangle estimates. Added tests check accepted/rejected URL options and compare all oriented triangles and vertex attributes across three tile partitions.

## Validation

- Focused terrain + CP03 regressions: **17/17 tests passed**.
- `npx tsc --noEmit`: passed.
- `npm run build`: passed; Vite retained the pre-existing large-bundle advisory.
- `git diff --check`: passed before checkpoint commit.
- Headed Playwright browser comparison: seed `731942`, revision 6, 1664 m / 500-cell terrain, High preset, 1280×720 canvas, DPR 1, same menu-preview camera, Metal verified as `ANGLE (Apple, ANGLE Metal Renderer: Apple M5, Unspecified Version)`. All runs reported no page or console errors. The independently initialized preview camera differed by less than 0.0004 m across captures; settings and FOV matched.

| Renderer option | Tile meshes | Intersecting meshes | Total terrain triangles | Estimated triangles in intersecting meshes |
| --- | ---: | ---: | ---: | ---: |
| Original | 1 | 1 | 500,000 | 500,000 |
| 64 cells | 64 | 26 | 500,000 | 212,992 |
| 128 cells | 16 | 9 | 500,000 | 291,840 |
| 256 cells | 4 | 3 | 500,000 | 380,928 |

These are bounding-frustum geometry estimates, not measured GPU work, draw-call deltas, or performance results. The captures use the menu preview and do not establish gameplay performance or compare multiple active gameplay routes. Boundary geometry duplication and additional render meshes remain costs. Screenshots and structured capture data, all outside Git, are in `outputs/day-sprint/2026-12-14/terrain-{original,tile64,tile128,tile256}.png` and `cp04-terrain-render.json`.

## Status and next step

**Experimental evaluation implemented; promotion not justified.** Keep the default original path. Next CP04 work should compare representative active-world routes and render counters with controlled camera/capture timing before deciding whether any cell size is useful. CP01 exact-SHA CI is still a prerequisite for pushing the CP02/CP03/CP04 commit chain.

## 2026-12-15 isolated integration review

The CP04 source and QA changes were selectively carried onto current CP03 remote candidate `ff205a1` in local worktree `/Users/romansvora/.codex/worktrees/v018/Tideland-cp04-prep`; unrelated CP03 asset, CP05, CP06 and CP08 commits were not included. The terrain option remains development-only and defaults to the original single mesh. Rendering tiles derive from the same source vertices; gameplay height queries, collision geometry, world seed/revision and saves remain unchanged.

- Focused `src/rendering/terrainTiles.test.ts`: **6/6 passed**.
- `npx tsc --noEmit`: passed.
- `npm run build`: passed (existing large-bundle advisory).
- `npm ci`: passed on Node 22 / arm64, 0 vulnerabilities.
- The updated 12-sample headed Metal terrain QA has not yet been rerun on this exact integration candidate. Prior `2bc5a2d` evidence applies only to that earlier SHA.
- The original-versus-tiled experiment does not establish a performance win: earlier measures are frustum-intersecting geometry estimates and RAF scheduling only. The original renderer remains default.

Status: **locally integrated, unit/build validated, browser QA pending, experimental and not remotely integrated**. Do not push while required CI #346 for CP03 is active.
