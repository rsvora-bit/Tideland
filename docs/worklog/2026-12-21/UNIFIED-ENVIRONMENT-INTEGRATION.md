# Unified environment QA candidate

## Sources and scope

This local candidate combines world composition `aa206e3c1a9f42774aaff96226595842d6d7bd96`, Claude V2 `773c3df8c3f776840855b306706d33c605db0938`, and Antigravity's rendering and texture pipeline through `4eb713eb30795b555c4f15521e86beb25855f21a` (including `ab3adfd` and `cb164c3`). Source branches remain intact. No remote branch or release was changed.

The QA showcase places authored vegetation and rocks at coastal sites and adds a forest clearing and rocky slope. It suppresses overlapping grass and non-interactive understory reversibly, retains harvestable nodes, and adds a collidable timber pier where terrain permits. Instanced meshes share materials and geometry; distance selects three LODs. Roads use polygon offset. World generation, save schema, map and waypoint coordinates remain unchanged. Showcase colliders are temporary and QA-only.

`src/rendering/environmentAssetProfile.ts` defines model files, texture files, encoding and channel packing independently of placement. Replace this profile and matching exports when approved. GLB mesh names must retain the `name__lodN__slot` contract (`bark`, `foliage`, `rock`) and local origins. KTX2 is preferred with matching WebP fallback, reported in diagnostics. Packed normal maps use RGB for normals and alpha for roughness; separate roughness maps are also supported. The original source files and KTX2 manifest remain available. No production activation is approved.

The coastal terrain shader and enhanced lighting are opt-in. The original shader and cache key are retained when the preview is off. Existing historical worlds keep their original generation behavior.

## Validation

- Vitest: 128 files, 981 passed, 1 skipped. The skip is pre-existing. TypeScript, production build and explicit QA build passed. Vite warns about the existing large main chunk.
- Final built QA on headed Chrome 159, NVIDIA RTX 5060, ANGLE/D3D11: 15/15 gameplay checks, no console errors. Tested isolated new save, reload, gathering, container blocking, map, waypoint, toggle and menu. No personal saves were used.
- Final build loaded 7/7 compressed KTX2 textures, zero WebP fallbacks, 18 batches and 153 placements at seed 731942. The normal production build contains no unified showcase bridge or QA environment assets. The existing general-purpose KTX2 loader and transcoder also serve other development-material functionality.
- Screenshots and raw data are outside Git at `T:\Tideland-qa\unified-environment-final`. `baseline-*.png` shows the earlier coastal QA candidate at `aa206e3`; `candidate-*.png` shows the final built V2/KTX2 candidate. Four views each have day, rain and night images. The final candidate has no benchmark samples in `candidate.json`; `candidate-measurements.json` contains the separate timed run, and `baseline.json` the earlier baseline.

## Performance evidence

Seed 731942, 1280×720, High, VSync off in settings, fixed camera per site, three two-second windows per site. The baseline and candidate were captured sequentially in separate browser contexts. Figures below are means of the three window summaries. The candidate measurement preceded the final opt-in gating and diagnostic-only changes; the final build was checked separately. GPU figures are rolling asynchronous timer-query percentiles, not presentation times. All query states were valid, with zero disjoint events; the candidate reported 34–36 dropped queries in the sampled diagnostic windows.

| View | RAF FPS base / candidate | RAF p95 ms base / candidate | RAF 1% low base / candidate | GPU p50 ms base / candidate | GPU p95 ms base / candidate |
| --- | ---: | ---: | ---: | ---: | ---: |
| Industrial pier | 165 / 165 | 6.20 / 6.17 | 161.07 / 161.29 | 1.89 / 1.86 | 3.53 / 3.45 |
| Rocky cove | 165 / 165 | 6.20 / 6.20 | 161.29 / 161.29 | 2.53 / 2.44 | 4.10 / 3.98 |
| Forest | 165 / 165 | 6.17 / 6.10 | 161.07 / 161.29 | 2.46 / 2.65 | 4.07 / 4.29 |
| Rocky slope | 165 / 165 | 6.20 / 6.17 | 161.29 / 161.07 | 2.53 / 2.83 | 4.14 / 4.54 |

| View | Draw calls base / candidate | Triangles base / candidate | Game callbacks/s base / candidate |
| --- | ---: | ---: | ---: |
| Industrial pier | 180 / 173 | 1,479,245 / 1,450,996 | 418.15 / 401.59 |
| Rocky cove | 236 / 223 | 1,510,580 / 1,505,266 | 367.03 / 363.87 |
| Forest | 237 / 252 | 1,538,413 / 1,691,690 | 361.80 / 344.00 |
| Rocky slope | 261 / 272 | 1,544,013 / 1,613,999 | 340.61 / 313.54 |

RAF is capped near 165 Hz; callback rate is MessageChannel scheduling, not displayed FPS. No PresentMon capture was made. GPU queries suggest additional cost in forest and slope, but these short, non-interleaved samples cannot establish a presentation regression. Scene texture estimate rises from 29.35 to 31.69 MiB; the seven compressed environment textures account for 2,446,864 bytes. This estimate excludes render targets, geometry and driver overhead. Renderer texture counts ranged from 108–111 versus 104 in the baseline.

## Review and limitations

The pier and cove retain open sightlines; forest and slope add distinct compositions. Close conifer foliage can look very dark and the industrial view remains sparse. Some distant floating original-world rocks are visible in both baseline and candidate. Review the images before approving production. Future work can tune density and test longer interleaved GPU runs if needed. No production activation or final asset approval has been made.
