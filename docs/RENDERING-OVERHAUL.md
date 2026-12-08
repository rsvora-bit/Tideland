# v0.17.0 — Rendering, lighting and atmosphere overhaul

2026-12-08 · source audit at `1bd7b6587253d53079edb3a5fe63c1c64101db93`. Owner requested explicit improvement of lighting, shadows and graphics as part of World Overhaul. This document specifies a staged implementation, not completed features or measured visual/performance results. No engine migration.

## Existing renderer (verified source)
| Area | Actual code and baseline |
| --- | --- |
| Renderer | `src/app/GameApp.ts`: WebGLRenderer, sRGB output, ACESFilmicToneMapping, brightness/exposure, PCFSoftShadowMap; DPR/renderScale and world/held-item passes separated. |
| Sun, fill, fog | `src/world/atmosphere.ts`: directional sun, hemisphere fill, FogExp2; revision 6 coastalLighting profile, day/night and storm response, snapped camera-relative shadow target. |
| Shadows | Atmosphere.setShadowSettings: 1024/2048/3072 map sizes, 35–120m distance clamp; GameApp.applySettings applies explicit shadow settings after world preset. One directional shadow map, not cascades. |
| Post processing | `src/rendering/WorldPostFX.ts`: half-float composer with depth, RenderPass → DepthAO → bloom → grading → OutputPass → FXAA. Low/Medium direct rendering; High/Ultra composer only if enabled. Existing AO/bloom flags are boolean. |
| Contact AO | `src/rendering/DepthAO.ts`: actual depth, 8 taps, limited distance and strength; not full global illumination. |
| Wetness | GameApp routes weather and wetness to environment, survival props, structures and stations. Environment.setWeatherWetness drives surface uniform and puddles. |
| Water | Atmosphere ocean shader already has animated waves, Fresnel-style response, terrain height sampling, shore foam, storm crest and underwater tint. No verified scene reflection pass. |
| Settings | `src/core/types.ts`, `src/save/storage.ts`, `src/ui/UI.ts`: existing independent shadow distance/quality, water/weather quality, AO, bloom, post-processing, texture/model settings, brightness and render scale. Preserve keys, localization and legacy normalization. |

## Ordered work packages (can overlap offline asset processing)
1. **R0 — reference and instrumentation**: capture matched original/candidate frames in six fixture zones; clear noon, dawn/dusk, night, fog and storm, fixed camera/FOV, time, weather, viewport and effective DPR. Record active renderer path, shadow size/distance, enabled passes, texture estimates, calls, triangles, startup, GPU timer support (disjoint samples rejected). Add actual full-preset comparisons, not only texture resolution.
2. **R1 — light and material response**: retain current sun/hemisphere and revision contracts, tune physically plausible direct/fill ratios, daylight and night readability, fog/sky consistency, exposure and neutral material color. Evaluate generated environment lighting/probes only if useful; do not claim real-time GI. Keep current appearance as reversible reference. No per-frame probe generation or global uncontrolled exposure change.
3. **R2 — shadows and grounding**: improve bias/normalBias, stable texel snapping and near/far coverage; evaluate cascades only after single-map profiling, with strict draw-call budget, consistent alpha-tested foliage/wind and stable transitions. Validate terrain, resources, structures, held item and normal maps. Avoid floating rocks, acne, peter-panning and shimmering. Keep Low viable and shadow-off honored.
4. **R3 — post FX**: evaluate depth-aware AO sampling/blur and contact grounding, exposure/tone mapping, subtle bloom, grading and antialiasing. Keep output color conversion exactly once; verify direct/composer parity, held-item/HUD separation, resize, context restoration, disposal and alpha-cutout depth. No unsupported promise of TAA or volumetric GI. Optional adaptive exposure must be bounded and not override user's brightness control.
5. **R4 — atmosphere/weather**: improve sky/horizon coherence, distance fog, cloud silhouettes, rain/wetness and storm lighting; evaluate light shafts or reduced-resolution volumetric approximation only if matched GPU tests justify it. Preserve simulation time, weather state, hazards and wetness behavior. Keep temporal effects deterministic for A/B capture.
6. **R5 — water and reflection**: improve multi-scale normal waves, shoreline foam, shallow/deep transition, sun highlights and underwater response. Approved foam/surface masks require suitability review. Evaluate bounded reflection approximation first; planar/SSR only if quality, browser support and GPU cost allow. Preserve water level, terrain height sampling, swimming, collision and gameplay.
7. **R6 — settings and rollout**: retain existing preset values as baseline, define measured effect levels and effective hardware caps. Avoid adding redundant toggles; add separate shadow/AO/reflection/volumetric quality only when implementation warrants it. Maintain old saved values, Custom behavior and Czech/English. Runtime overrides on Development Island must never persist; ordinary world promotion requires separate acceptance. No 4K mandate.

## Quality gates
- Same geometry/camera/lighting inputs for material comparisons; same assets for lighting comparisons. Never compare two simultaneously changed pipelines as proof of individual improvement.
- Owner accepts actual dry/wet/day/night screenshots and gameplay. Include full world routes and at least multiple normal seeds before production promotion.
- Test Low/Medium/High/Ultra actual effective settings, disable switches, zero unexpected WebGL/console errors, bounded resource lifecycle across reset/reload/resize, legacy settings and byte-identical normal saves in island.
- CI SwiftShader is functional only. Windows RTX 5060 and Mac Apple Silicon hardware measurements required for performance claims; compare matched settings and repeated runs. Proposed guardrail: no reproducible frame-time regression above 10% without owner approval. Target asset/runtime budgets are hypotheses until measured.
- The reported Windows reference at 2560×1440 High, seed 731942, VSync 165Hz is 165 average FPS, 158.73 1% low, P95 6.20ms; capped and not GPU headroom evidence. VSync-off 302.4 MessageChannel callbacks versus 71.6 RAF callbacks are different signals, not presented FPS or GPU throughput. Preserve raw runs and seek PresentMon / GPU timing where supported.
- Required full archive QA and legacy-save checks remain final release gates. Main, immutable tags, public Pages and source version stay unchanged during development.

## Coordination
ChatGPT owns design, source review, evidence, and direct supported repository changes. Mac Codex implements and previews game code when a local renderer is required. Windows Codex owns offline asset processing, compression/LOD and hardware benchmark, with no overlapping edits. Dot monitors read-only. Work in coherent family packages, not one CI per effect or asset. No simultaneous writes or production release without owner authorization.
