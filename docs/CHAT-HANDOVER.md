# Tideland — context for new chats

Last reviewed: 2026-12-21 (Europe/Prague), after CP07 resource-ownership work. This is a handover, not proof of the current branch state. Verify the live branch, recent commits and relevant CI before acting.

## Start here

- Repository: https://github.com/rsvora-bit/Tideland
- Canonical development branch: `dev/v0.19.0-player-experience`. Read this file on that branch, not the default branch.
- Read [AGENTS.md](../AGENTS.md), [CLAUDE.md](../CLAUDE.md), [roadmap](ROADMAP-WEB.md), [v0.19 plan](V0.19.0-PLAYER-EXPERIENCE-PLAN.md), and [workflow rules](WORKFLOW-RULES.md). Historical rules and worklogs may refer to older branches.
- Check the current HEAD and latest commits. Inspect relevant diffs, worklogs and CI jobs on the exact SHA. State what you could actually read. If you cannot access GitHub or the full files, say so and request only the missing files.
- Keep main, published tags, releases and Pages untouched unless Roman explicitly requests a release. Coordinate a single writer to the development branch. Verify HEAD immediately before writes and preserve other agents' work. Never force-push.

## Project and decisions

Tideland is an original browser survival game using TypeScript, Three.js, Rapier and Vite. Rust is a reference for the quality and interaction of systems. Keep original art and identity, licensed assets and readable Czech/English names. Preserve save IDs, world generation and user saves unless an explicitly scoped migration is approved.

Roman approved the following direction on 2026-12-20. The roadmap is a plan, not permission to publish or to implement all future versions at once.

| Version | Intended player outcome |
| --- | --- |
| 0.19 | Finish Player Experience and validate the release candidate. |
| 0.20 | Building 2.0: coherent building pieces, support, permissions and base upkeep. |
| 0.21 | Survival and economy: crafting, workbenches, research, processing, recycling and survival interactions. |
| 0.22 | Living island: renewable loot and wildlife, meaningful locations, navigation and progression. |
| 0.23 | Original visual overhaul: map, world, assets, materials, animation and audio over stable mechanics. |
| 0.24 | Co-op prototype and server-authoritative foundations; preserve offline single-player. |

These boundaries may change with owner approval. Do not copy Rust assets or code. Treat the [Gemini research](https://docs.google.com/document/d/1KJ3XSW-TwsHTaLBNBgyanvFaXLi-eIVYCK83asx1bMo/edit) as a dated audit and suggestions, not implementation instructions. Verify claims against current code; the research saw an older SHA and could not run the game.

## Snapshot at handover

- Published baseline: v0.18.0. v0.19 is in development; release requires Roman's authorization.
- CP01: startup recovery implemented; visual/performance limitations and optional further profiling remain in the validation records.
- CP02: movement and physics integrated. Some manual pointer-lock and presented-frame checks remain limitations.
- CP03: eight viewmodel prototypes are owner-approved in QA/DEV, including the hunting bow, field spear and salvage revolver with authored animations. Roman's approval is recorded in Claude's commit `06d94c6` and the [weapons worklog](worklog/2026-12-20/V0.19.0-CP03-B-WEAPONS.md). Claude's source and approval commits were cherry-picked in order onto dev as `dd5ea6d` and `ffe3d70`, preserving the latest CP05 and quick-CI history. Windows headed-Chrome QA on RTX 5060 passed bow 12/12, spear 11/11 and revolver 12/12 with ANGLE/D3D11 and no console errors; details and local evidence paths are in [CP03 Windows QA](worklog/2026-12-21/CP03-WINDOWS-RTX5060-WEAPONS.md). The integrated prototypes remain QA/DEV-only and absent from the ordinary production build. Quick CI #388 on `1cf3718` completed successfully, including validation and production builds. Full subsystem QA, Tech Tree and other long checks were skipped by the configured Quick CI routing and are not counted as passes. Shotgun, limb flex and spear throw remain outside the approved prototype scope.
- CP04: spatial audio integrated; Mac and Windows functional QA reported. Owner listening approval is still needed unless a newer record says otherwise.
- CP05: harvesting feedback and CP03 integration are in the shared history from `191b6e3`. The 2026-12-20 worklogs record harvest yield/feedback QA and the follow-up interaction-target visibility regression fix. Ancestor visibility is now included in crosshair target and occluder selection. Do not claim swing-apex synchronization with CP03 prototypes because those prototypes remain QA/DEV-only and authored contact timing is not wired into production gathering.
- CP06: onboarding and progression are present at `e31f998` and included in descendants. Local final validation recorded 927 passed / 1 skipped plus Windows RTX 5060 QA. GitHub CI #385 at docs descendant `960bf34` was still running when the fast-CI routing change superseded it. The CP06 progression, starter-shore, survival and death/respawn jobs had passed; Tech Tree failed during Playwright system setup before assertions because the Ubuntu 26.04 Microsoft apt repository returned HTTP 403. This is an environment setup failure, not a Tech Tree assertion result. Do not count running, skipped or cancelled material shards as passes.
- CI routing: ordinary `dev/**` pushes now default to Quick CI, TypeScript, unit/necessary checks and the immutable production build. Automatic long subsystem QA can be restored by setting the single repository Actions variable `TIDELAND_AUTO_DEEP_QA=true`. Manual Subsystem and Full Release QA, pull-request routing, `main`, and release gates are unchanged. Skipped jobs remain explicitly skipped, never passed. See [CI infrastructure](CI-TEST-INFRASTRUCTURE.md) and the routing tests.
- CP07: a shared Three.js disposal policy now handles reference-counted textures by material owner, deduplicates ordinary GLTF texture disposal and preserves transferred/shared textures. World replacement teardown is isolated in `src/app/worldSessionLifecycle.ts`. The deterministic synthetic lifecycle check measured one lingering cached texture ref before and zero after. Full unit suite passed 954 with one existing skip, TypeScript and production build passed. Details are in [`CP07-RESOURCE-OWNERSHIP.md`](worklog/2026-12-21/CP07-RESOURCE-OWNERSHIP.md). This is not a GPU-time/FPS measurement; pending CI and release QA are not implied by local validation.
- Graphics overhaul (priority change 2026-12-21): Claude prepared a local QA/DEV-only coastal showcase (`__TIDELAND.coastShowcaseForTest`). It uses approved CC0 PBR terrain, rock, road and POI surfaces, an original Blender industrial set, dune grass and textured horizon massifs. It is not enabled in production and not pushed. Its scene texture estimate is over the CP02 budget. Evidence, measurements, limitations and owner decisions are in the [coast showcase worklog](worklog/2026-12-21/V0.19.0-GFX-COAST-SHOWCASE.md). Roman approved the visual direction on 2026-12-21; production enablement is not approved. Next: Codex integration of the showcase as QA/DEV, then a memory/KTX2 pass before any promotion.
- CP08: exact-candidate Full Release QA, hardware review, independent audit and explicit release authorization remain gates.

## Work and handoffs

| Role | Focus |
| --- | --- |
| Roman | Scope, visual/listening approval and release decisions. |
| ChatGPT | Technical direction, roadmap, scoped GitHub changes and independent review. |
| Claude chat | Architecture and independent technical review. |
| Claude Code | macOS/M5, Blender, original assets, animation, materials and visual QA. |
| Codex | Windows/RTX, gameplay code, integration, tests and CI. |
| Gemini | Read-only research and design options. |
| Dot | Read-only CI, PR, Pages and release monitoring. |
| Antigravity | Local work when explicitly assigned. |

Assignments can be changed by Roman. Do not assume an agent is currently running because a task appears here. Coordinate before writing overlapping files or the shared branch.

At the end of each coherent work package, update the snapshot with the delivered commit or PR, scope, tests, CI status and exact limitations, remaining work, owner decisions and next owner. Update relevant worklogs for detailed evidence; keep this summary short. If work stays local, report its SHA and location to Roman and label it local. Avoid claiming skipped or pending checks passed. The CP05 interaction-target visibility regression is recorded in [`CP05-INTERACTION-VISIBILITY.md`](worklog/2026-12-20/CP05-INTERACTION-VISIBILITY.md); it does not touch CP03 prototype assets. Do not push merely to refresh this document during someone else's work; include updates in the next authorized coherent commit.

### v0.19 environment-art package (Claude, local)
QA-only original vegetation (spruce, pine, fir, oak, birch, bush, fern, juniper, marram, seagrass, stump, log, twigs), rocks (pebbles, 2 boulders, sea cliff, strata) and 7 PBR ground/bark/rock materials, each with 3 LODs, staged by `envArtShowcaseForTest` in coast, forest-clearing and rocky-slope compositions. Details, measurements and limits: [`V0.19.0-ENVIRONMENT-ART.md`](worklog/2026-12-21/V0.19.0-ENVIRONMENT-ART.md). Not integrated. Iteration 2 (v2, default) adds volumetric crowns, a fix for black back-facing foliage, plane-cut rocks, bilberry undergrowth and a packed 512 texture set (≈21 MB uncompressed; KTX2 path described, not produced). v1 exports are kept unchanged.

### v0.19 visual overhaul — environment art v3 (Claude, transfer branch)
`transfer/claude-v019-visual-overhaul` adds:
* new terrain, bark, industrial and building PBR families (1024 + 512, packed normal/roughness);
* v3 vegetation, rocks and industrial models;
* five QA-only scenes (coast + pier, dense forest, forest path, rocky slope, building yard) behind the existing `envArtShowcaseForTest`.

Every capture view is within 550 draw calls / 2.6M triangles. Texture memory exceeds 32 MiB until KTX2 encoding (toktx not
available on Mac). Base-game vegetation is suppressed (QA, render-time) inside the demonstration zones; `suppressionZones()` is the interface for world-generator exclusions. Details, budgets and Codex instructions: [`V0.19.0-VISUAL-OVERHAUL.md`](worklog/2026-12-21/V0.19.0-VISUAL-OVERHAUL.md).

### v0.19 industrial world art (Claude, transfer branch)
`transfer/claude-v019-industrial-art` adds QA-only industrial sets with 3 LODs, UVs and `collision.json`:
* abandoned harbor;
* warehouse with a walkable interior;
* overgrown scrapyard.

It also adds 8 new PBR families (`textures-ind`) and three in-game compositions: harbor in the morning, warehouse in rain,
scrapyard at night. All views are within 550 draw calls / 2.6M triangles. Texture memory exceeds 32 MiB for harbor and scrapyard
until KTX2 (Antigravity's `compress-env-art-ktx2.mjs --root=assets-qa/env-art/textures-ind`). Details and integration steps:
[`V0.19.0-INDUSTRIAL-ART.md`](worklog/2026-12-21/V0.19.0-INDUSTRIAL-ART.md).

## New chat prompt

```text
Pracujeme na Tidelandu. Na GitHubu otevři větev dev/v0.19.0-player-experience
v rsvora-bit/Tideland. Přečti docs/CHAT-HANDOVER.md, AGENTS.md,
CLAUDE.md, aktuální roadmapu a plán v0.19. Ověř aktuální HEAD, poslední
commity a CI. Shrň, co je hotové, co je pouze lokální/QA, co zbývá
a jaké rozhodnutí čeká na mě. Přiznej chybějící přístup. Zatím nic neměň.
```

## Role-specific prompts

**ChatGPT**

```text
Přečti docs/CHAT-HANDOVER.md a instrukce na aktuální dev větvi.
Ověř HEAD a CI. Převezmi technické vedení, vysvětli stav a navrhni
jeden ucelený další krok. Při dokončené práci aktualizuj předání.
```

**Claude chat**

```text
Přečti docs/CHAT-HANDOVER.md, AGENTS.md a CLAUDE.md na aktuální dev
větvi. Ověř dostupný HEAD a převezmi roli nezávislého technického
poradce. Shrň stav, rizika a další rozhodnutí. Když nemáš zápis,
připrav krátkou aktualizaci předání pro Romana nebo zapisujícího agenta.
```
