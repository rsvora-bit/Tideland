# 08 — Reversible world integration gate

Status: REVIEW REQUIRED — no new visual family promoted to ordinary worlds.

- Started: 2026-12-12 08:47 CET
- Completed: 2026-12-12 08:50 CET
- Starting SHA: `c3a80c1c0d857c794f2822a59561a31a5da21cbf`
- Result/source SHA: `c3a80c1c0d857c794f2822a59561a31a5da21cbf`

## Current integration state

All CP29–CP32 externally sourced material and model variants remain available only through the Development Island test paths. Ordinary procedural-world materials, geometry, gameplay, IDs, seed/revision and save schema remain on their existing defaults. Existing rollback is the Original selector / existing source material and the generated-model fallback. No release configuration or public Pages setting changed.

| Candidate family | Island candidate | Ordinary-world default | Gate still required |
| --- | --- | --- | --- |
| `rock_01`, `Ground085` | Existing pilots on real Development Island surfaces | Original | Owner A/B acceptance, all-preset/wetness review, world-scale texel density and performance |
| Five selected rock surface IDs | Shared material cache, actual rock targets | Original | Owner review and scale/normal response across rock/cliff meshes |
| Three selected soil IDs | Shared cache, isolated terrain sample | Original | Owner review and biome/wetness/blending acceptance |
| `fern_02` | Three samples in the forest test zone, four LODs | Procedural fern | Owner model/cutout/silhouette review; batching, culling, wind and shadow checks at vegetation scale |
| Other selected material/model registry candidates | Not downloaded as part of this package | Existing source assets | Verify exact source package and license, then owner asset-specific approval before import |

## Required promotion procedure

1. Roman approves the exact material/model on Development Island, with matched conditions and a recorded candidate SHA.
2. Add one reversible family integration to the shared renderer/world asset path; keep explicit Original fallback.
3. Run direct unit/asset checks and World/Save/Interface/Development Island QA at that exact SHA. Test multiple fixed seeds and actual hit/contact/interaction behavior.
4. Check normal save slots and historical migrations using isolated copies. No original save is opened destructively.
5. Measure a representative whole-world frame-time/cost set on Apple M5 and RTX 5060 Windows separately; do not compare the two devices as a version regression.
6. Roman approves the integrated whole-world appearance and a final release gate is completed before any release metadata/default changes.

This is a handoff gate, not a rollout approval. Do not turn the local candidate list into a public default because a development QA run passed.
