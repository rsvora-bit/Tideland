# Tideland v0.23.0 — Visual Overhaul

## Goal
The largest visual upgrade so far. Make the island feel convincing at walking distance and from a balloon, while protecting smooth frame pacing. This is a proposed scope for Claude Code. Verify actual modules and asset licenses before implementation. Keep v0.22 worlds and saves compatible.

## Production order
1. Capture repeatable v0.22 baseline scenes on the RTX 5060 and record hardware, resolution, quality, VSync, seed, commit, frame times and memory. Inspect existing material and asset pipelines. No invented measurements.
2. Build a reusable original PBR material library for terrain, cliff, sand, gravel, ore, bark, metal, concrete, glass and wood. Use consistent texel density, normal/roughness maps, variation and distance blending. Prefer compressed textures with mipmaps and bounded memory. Avoid repetitive tiling and shimmering.
3. Improve lighting and atmosphere: coherent daylight and night lighting, fog and horizon, wet surfaces and puddles during rain, storm transitions, restrained reflections and stable shadows. Preserve visibility and readable gameplay.
4. Replace weakest models with original or properly licensed assets: trees and canopy, rocks and ore, containers, doors and windows, Outpost stalls and NPC clothing, Harbor cranes and structures, wrecks, balloon and train interiors. Add close-range details and matching collision and interactions. Track provenance and license in the asset manifest.
5. Upgrade vegetation and animation: wind with coherent motion, varied species and silhouettes, stable LOD transitions, animal locomotion and contact with terrain. Check for tree spikes, clipping, distant entrances appearing late and animated props causing stalls.
6. Apply the visual language to Outpost, Harbor, Cargo Ship, metro stations and islands. Add readable signs, interior lighting, believable props and varied materials. Check doors, glass, entrances and terrain from both sides.
7. Profile CPU/GPU separately where supported. Use instancing, spatial culling, streaming, LOD, shared materials and bounded draw calls. Preserve off-screen shadow needs. Avoid heavy work when opening Toolbox or entering storms. Do not silently lower quality to claim a performance gain.
8. Compare baseline and candidate using the same seeds and scenes, including first entry, rapid turns, dense forest, storm, Toolbox, Outpost at night, Harbor, metro and balloon. Report average, 1% low, p95/p99 when available, memory and screenshots. Test Windows and macOS where available; identify unavailable hardware explicitly.
9. Update README, changelog, asset credits, performance notes and release checklist. Keep feature work on this branch. No merge, tag or release without Roman's approval.

## Acceptance
- No visual holes, flickering or obvious texture repetition in the reviewed scenes.
- Interaction and save/load behavior preserved. New assets have documented rights.
- Baseline and candidate screenshots and metrics are comparable. Investigate regressions, especially frame spikes.
- Deliver in coherent milestones with small targeted checks. Re-run failed checks after fixes, reserve full release QA for the final candidate.

## Prompt for Claude Code
Work autonomously on dev/v0.23.0-visual-overhaul. Read this plan and inspect the repository first. Implement the visual overhaul in the order above, reusing existing systems and creating original assets where practical. Spend the available time on visible improvements and smoothness. Commit milestones to this branch, keep evidence and document any unfinished work. Do not touch main, publish releases or modify saves without a compatibility plan. Ask Roman to review representative screenshots and gameplay at the end.
