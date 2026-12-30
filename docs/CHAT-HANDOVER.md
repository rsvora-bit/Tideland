# Tideland — context for new chats

Last reviewed: 2026-12-30 (Europe/Prague), during v0.22. This is a handover, not proof of the current branch state. Verify the live branch, recent commits and relevant CI before acting.

## Start here

- Repository: https://github.com/rsvora-bit/Tideland
- Canonical development branch: `dev/v0.22.0-outpost-fauna-2`. Read this file on that branch, not the default branch.
- Read [AGENTS.md](../AGENTS.md), [CLAUDE.md](../CLAUDE.md), [roadmap](ROADMAP-WEB.md), [v0.20 plan](V0.20.0-WORLD-SURVIVAL-OVERHAUL-PLAN.md) and its [areas](v0.20/AREAS.md), and [workflow rules](WORKFLOW-RULES.md). Historical rules and worklogs may refer to older branches.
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

- 2026-12-30, **v0.22 is built, both phases** (assigned by Roman, not released). In the game: garden, seven reworked and five new animals, Outpost, horses, ore models, cargo ship, Harbor with docking, balloon, fishing 2.0, survey kit, radio, notebook, tracks, lightning fires, marked cargo, errands, three large wrecks. State, modules, limits and checks of each: [docs/v0.22](v0.22/). New worlds have revision 15; new save fields are optional. `NEXT_VERSION` is 0.22.0, package.json stays 0.21.0 until the release, and the changelog heading must read `Unreleased — v0.22.0`.
  - **Performance:** what was slow, what was changed and the numbers before and after: [PERFORMANCE.md](v0.22/PERFORMANCE.md). `PhysicsWorld` skips the step while `resting`: whatever adds, removes or moves a solid must go through its methods, never through `world` directly.
  - **Roman decides:** rewards of the errands (12 to 22 scrap), goods of the ship, Harbor and prices of the Outpost, whether fire may hurt the player or bases (now it does not), release.
  - **Codex on Windows, RTX 5060:** the list at the end of [PLAYTEST.md](v0.22/PLAYTEST.md).
  - **Next agent:** results of that playtest, then one Full Release QA which Roman starts. Known limits: the Outpost from its tower passes 2.6 M triangles, the metro still draws the surface (`scripts/qa/rendering/draw-census.mjs`).
- 2026-12-29: [v0.21.0 — Survival 2](https://github.com/rsvora-bit/Tideland/releases/tag/v0.21.0) published at `c13f0e8602f88e35811252696eac8f22bf45db3c`. Release build and checksum passed; [Pages](https://github.com/rsvora-bit/Tideland/actions/runs/52601929703) deployed latest and archive. Full Release QA was not a passing gate; Roman approved shortened verification. Next work is the [v0.22 proposal](v0.22-PROPOSAL.md) on `dev/v0.22.0-outpost-fauna-2`.

- 2026-12-28, **v0.21, final polish, is built** (assigned by Roman): save export and import with a copy of older saves, traces in snow and mud, breath, frost on train windows, no WebGL warnings at start, island made in steps. Results: end of [INTEGRATION.md](v0.21/INTEGRATION.md). Next: Roman's playtest on Windows and RTX 5060, then one Full Release QA which Roman starts. Not released.
- 2026-12-28, **v0.21, stage R is built** (assigned by Roman): rigs on opposite sides (`progression.rigEdition`), `LightSwitches.ts`, `playerShadow.ts`, `survivorFigure.ts`, new people and gear from `build_survivor_v21.py`. Results: [INTEGRATION.md](v0.21/INTEGRATION.md). The [proposal for v0.22](v0.22-PROPOSAL.md) is written, text only, and waits for the owner. Not released.
- 2026-12-27, **v0.21, stage S, fixes from the playtest, is built** (assigned by Roman): cab doors, curves (`src/world/railCurve.ts`), mouths of tunnels, rooms and light switches of the metro (`metroRooms.ts`, `metroEntrance.ts`, `MetroService.ts`, optional `progression.darkStations`), flight below the ground, sea haze, lights of the laboratories, sparks. Results: [INTEGRATION.md](v0.21/INTEGRATION.md). Next: stage R (rigs, light switches, shadow and figure of the player), then `docs/v0.22-PROPOSAL.md`, text only. Not released.
- 2026-12-27, **v0.21, stage Q, ocean overhaul, is built** (assigned by Roman after the candidate): materials and props of both rigs and the laboratories, two ventilation shafts, foam and floating crates. Props are drawn by `src/rendering/sea/seaProps.ts`, their places are in `src/world/rigFittings.ts`; no save field was added. Costs: [INTEGRATION.md](v0.21/INTEGRATION.md). Next: Roman's look, playtest and RTX 5060. Not released.
- 2026-12-27, **v0.21 candidate for the playtest:** the menu comes before the island, world entry is within its limit, the budget on the M5 passes. Builds say v0.21.0 candidate; package.json stays 0.20.0 until the release. No more large systems in v0.21 (Roman); the Large Oil Rig stays. Next: Roman's playtest and RTX 5060 by the [Windows guide](v0.21/WINDOWS-PLAYTEST.md), corrections, then one Full Release QA which Roman starts. Not released.
- 2026-12-27, **v0.21, stages K to P are built:** living map, details of the world, comfort, weapons and armour, defence of bases, Large Oil Rig, libraries in files of their own. State of each: [backlog](v0.21/BACKLOG.md), measurements: [INTEGRATION.md](v0.21/INTEGRATION.md). Open: Roman's playtest, looks and sounds, RTX 5060, one Full Release QA which Roman starts. Not released.
- 2026-12-27, **v0.21, stage J, integration:** old saves, regression and M5 measurements are in [INTEGRATION.md](v0.21/INTEGRATION.md). Loading is over its budget in v0.20 and v0.21 alike. Open: one Full Release QA (Roman starts it), RTX 5060 and the approval of looks and sound (Roman).
- 2026-12-27, **v0.21, stage I is built:** new loops and cues are the game's own synthesis (no new files, no new licences); `src/audio/music.ts` composes the pieces, `AudioMixer.updateMusic` plays them, `setCabin` muffles what is outside a closed cab. `tools/audio/preview-music.mjs` writes the pieces as WAV files. Next is J, integration.
- 2026-12-27, **v0.21, stage H is built:** ice in `weather.ice` (sixteen bands like the snow, `src/world/ice.ts`), `IceService` for walking on it. The value of `SPELL` stays .34; cold spells are at least .62 strong instead, which reaches the mild biomes too. Testers use the console command `winter frozen`. Next is I, sound and music.
- 2026-12-27, **v0.21, stage G is built:** materials of the metro, roads, bridges, laboratories and boats; all procedural, no new texture. Next is H, snow and ice. The look waits for Roman.
- 2026-12-27, **v0.21, stages A to F are built:** inventory, crafting, tree, new items, cabs of the engines, Small Oil Rig (world revision 14; older islands stay as they are). Next is G, the materials. The looks of B to F wait for Roman.
- 2026-12-27, **v0.21 has begun:** v0.20.0 is released and stays as it is. [Plan with the decisions](V0.21.0-SURVIVAL-2-PLAN.md), [backlog](v0.21/BACKLOG.md). Work goes stage by stage from A to J; no release, no change of main or tags without Roman.
- 2026-12-29, documentation only: the README, release checklist and Windows playtest guide now name both editions of the [Tideland Launcher](https://github.com/rsvora-bit/Tideland-Launcher): Windows `v0.5.2` (published) and Windows/macOS `v0.6.0` (in source, no release yet). No game code, world revision or tag changed. **Next:** link the macOS package once Roman publishes it.
- 2026-12-26, **items after Roman's descriptions:** all 123 items compared; 25 have a new model and icon (`models-v16`, `icons-v16`), two more only an icon; pictures in the [gallery](v0.20/GALLERY.md), not approved yet. Forty new items are written up in [v0.21-ITEMS](v0.21-ITEMS.md), none is built. Only targeted tests ran. **Next:** Roman's look and playtest, then one Full Release QA on the final candidate.
- 2026-12-26, the state before that: the package after Roman's second playtest is done: HUD, holes in the metro, sea bed, fish, [long frames](v0.20/reports/PERFORMANCE-HOTFIX.md), [check of the main island](v0.20/reports/ISLAND-CHECK.md), the points of Gemini's review and the [proposal for v0.21](v0.21-PROPOSAL.md). Only targeted tests ran on it; the Full Release QA below is older. **Next:** Roman's playtest and the RTX 5060 benchmark, new icons and models when they arrive, then one Full Release QA on the final candidate. Not released; main and tags untouched.
- 2026-12-26, before that: Full Release QA of v0.20 passed on `d47fba405161554d045119267408f9ab0b6471b0` ([32 of 32 jobs, none skipped](https://github.com/rsvora-bit/Tideland/actions/runs/51919980499)). Two runs before it failed on checks that had not followed approved changes or did not wait long enough on the slow CI; details in the [backlog](v0.20/BACKLOG.md). Not released: Roman's playtest and the RTX 5060 benchmark come first.
- 2026-12-26, **latest state of v0.20:** Roman's first playtest is worked in: hotfixes HF1 to HF3 (water, bridges, crossings, metro, zip line, trains, paths of the Development Island), snowfall (SN) and seventeen new benchmark scenes with a grand test and an own choice (BM). Results and limits: [backlog](v0.20/BACKLOG.md#playtest-of-2026-12-26-hotfixes-snow-benchmarks-claude-code). **Next:** the result of the Full Release QA of the candidate and Roman's second playtest by the [Windows guide](v0.20/WINDOWS-PLAYTEST.md). Not released; main and tags untouched.
- 2026-12-26, before that: the ocean package is built (stages O-A to O-H): deep sea in every new game (world revision 13), laboratories, diving, boats, submarine, bicycle. New pictures are in the README and the development section of the website. What is open: [backlog](v0.20/BACKLOG.md). **Next:** hotfixes from Roman's playtest, then one Full Release QA on the final candidate. Not released; main and tags untouched.
- 2026-12-25: stages 1 to 6 of brief v2 are built. Every new game gets world revision 12 (approved by Roman): roads, bridges, a railway with four engines and seven wagons, metro, caves, fishing, new places. Older saves keep their island. Fly Mode looks at the underground from outside (K, N). What is done, what waits for Roman's ears and eyes and what is left: [backlog](v0.20/BACKLOG.md); railway, cost and limits: [transport](v0.20/reports/TRANSPORT.md); how to play it: [Windows guide](v0.20/WINDOWS-PLAYTEST.md). Reserve in triangles is thin (2.599 of 2.6 million). Not released; main and tags unchanged.
- 2026-12-25, second pass of v0.20: hand models for 53 items, optional upkeep, world revision 10 with rivers, lakes, garage, boat shed, clinic and sunken boats, saves that stay valid in long games. [Results and what is not done](v0.20/reports/SECOND-PASS.md), [pictures for approval](v0.20/SCHVALENI.md).
- 2026-12-25, newest: stage 8 of the plan approved (roads, railway, metro, caves, fishing and more; brief v2). Its water batch is done, world revision 11: [report](v0.20/reports/WATER.md). Next: the transport graph.
- 2026-12-25: the dev server starts like the published game (waking, new hands), and the shader style Ultra Atmosphere by Antigravity is joined and repaired: [report](v0.20/reports/ULTRA-ATMOSPHERE.md). Roman approved the looks of the galleries. **QA from now on:** targeted tests per fix, one Full Release QA on the final candidate ([procedure](v0.20/QA-PLAN.md#stages)); the run below does not cover these commits. **Next:** Roman's brief after the Gemini research of water, roads, railways and metro; Windows playtest with RTX 5060 numbers. Not released, `main` and tags unchanged.
- 2026-12-25: Full Release QA of v0.20 passed on `22360ee1653881257a0ddef18ab5024d7875ac4e` ([32 of 32 jobs](https://github.com/rsvora-bit/Tideland/actions/runs/51778733148)). Contents, speed and what is not done: [second pass](v0.20/reports/SECOND-PASS.md). **Waits for** the Windows playtest on the RTX 5060. Not released.
- 2026-12-25, v0.20 in development on `dev/v0.20.0-world-survival-overhaul`: 46 new and 22 reworked items, building pieces, power, containers, vegetation distance, fish, wet models, lake prototype. [Quality pass and tests](v0.20/reports/QUALITY-PASS.md), [gallery](v0.20/GALLERY.md), [open lines](v0.20/AREAS.md). **Waits for** Roman's [Windows playtest](v0.20/WINDOWS-PLAYTEST.md), approval of the looks. Not released; `main` and tags unchanged.
- 2026-12-25, newest: Full Release QA of `8aac1f27f41a156862b210a15b13ad7b2caf66a3` passed ([32 of 32 jobs, none skipped](https://github.com/rsvora-bit/Tideland/actions/runs/51702768907)); it was merged into `main` as `7d6708b1d7024736a965039e7e46a17a0a4151e7` and tagged `v0.19.0`. Release, Pages, the public game, a v0.18 save and the archive are checked: [closure](worklog/2026-12-24/RELEASE-CLOSURE.md#release-2026-12-25). `NEXT_VERSION` is `0.20.0`, so builds of the branch call themselves a v0.20.0 candidate while `package.json` stays 0.19.0. v0.20 is developed on `dev/v0.20.0-world-survival-overhaul`, which starts at that commit. What is finished, in progress and planned: [v0.20 plan](V0.20.0-WORLD-SURVIVAL-OVERHAUL-PLAN.md) and [areas](v0.20/AREAS.md). Multiplayer is out of scope. Do not release v0.20 or change `main` and the tags without Roman's order.
- 2026-12-24: release closure on `dev/v0.19.0-player-experience`. The version is 0.19.0 / EA-19.0 in the source, release documents are ready, and the loading picture no longer blocks the game without a graphics card, which had failed Full Release QA. Results: [release closure](worklog/2026-12-24/RELEASE-CLOSURE.md). **Not published** until Full Release QA is green and Roman confirms his Windows test and the release.
- 2026-12-24: the final v0.19 hotfix is on `dev/v0.19.0-player-experience`: no jerk on precise strikes, drawn workbench tree, messages above the kitchen, barrel hit points, named samples and getting up with hands. See its [log](worklog/2026-12-24/FINAL-HOTFIX-2.md). **Next:** Roman and Codex test on Windows, Full Release QA, Roman confirms the release. Then `dev/v0.20.0-world-survival-overhaul` starts from the released commit by the [v0.20 plan](V0.20.0-WORLD-SURVIVAL-OVERHAUL-PLAN.md).
- 2026-12-24: the last package before the playtest is on `dev/v0.19.0-player-experience`: swimming arms, frame meter, denser woods (world revision 9), places for birds, small animals, solid branches, plain strike marks, barrels and food crates, new map, new workbenches and a field kitchen. See its [log](worklog/2026-12-24/FINAL-PACKAGE.md) for the tested commit, results and limits, and [loot and cooking](LOOT-AND-COOKING.md). **Next:** Roman's playtest on the RTX 5060 by the [handover](worklog/2026-12-22/WINDOWS-TEST-HANDOVER.md). Release waits for Roman.
- 2026-12-24: the last playtest hotfix is on `dev/v0.19.0-player-experience`: swimming, waking up, storms, birds and sounds, seven abandoned places, solid shapes, throwing, renewal, a new Development Island and walking benchmarks. See the [final log](worklog/2026-12-24/FINAL-HOTFIX.md) for the tested commit, results and limits. **Next:** Roman's Windows playtest by the [handover](worklog/2026-12-22/WINDOWS-TEST-HANDOVER.md#last-playtest-before-the-release-2026-12-24), Codex measures the RTX 5060, then Full Release QA and the release order.
- 2026-12-23: everything for v0.19 is on `dev/v0.19.0-player-experience`; it is the only active branch beside `main`. It adds the shader styles, fixes after the Gemini audit, the v0.18 / v0.19 gallery and release documents. See the [final integration log](worklog/2026-12-23/FINAL-INTEGRATION.md) for the tested commit, results, audit status and branches. Waits for Roman's playtest, RTX 5060 results and the release order. Older entries below name transfer branches that are now integrated.
- 2026-12-23: `transfer/claude-v019-final-integration` has the final playtest hotfix after Roman's RTX 5060 test: frame pacing, menu picture, walked benchmarks, settings search, torch, grounded rocks and paths. See the [hotfix log](worklog/2026-12-23/FINAL-PLAYTEST-HOTFIX.md) for results and limits. Waits for Roman's second Windows test.
- 2026-12-22: `transfer/claude-v019-final-integration` also has the [visual catalogue pass](worklog/2026-12-22/VISUAL-CATALOGUE-PASS.md): every model and material checked, the last old surfaces and hand tools replaced, unused files removed. The [catalogue](VISUAL-CATALOGUE.md) lists what is new, unchanged and kept. High on M5 has a preliminary GPU p95 limit of 14.5 ms (Roman, 2026-12-22; reference 12.5 ms); `6583868383171b6968f59091dbe76d7b4a295953` passes 17/17 in five runs, see the [M5 budget](performance/CP02-M5-PERFORMANCE-BUDGET.md). Later commits on the branch change documents only. **Next owner: Codex** — Windows RTX 5060 QA by the [test handover](worklog/2026-12-22/WINDOWS-TEST-HANDOVER.md); final performance approval depends on it. Not merged into dev; no CI or RTX 5060 result.
- 2026-12-22: the same branch holds the final visual polish and phase 2 candidate: benchmarks, live menu, revision 7 island, eight locations, KTX2, wildlife, weather effects, Ultra and the GameApp split. See the [phase 2 log](worklog/2026-12-22/VISUAL-POLISH-PHASE2.md) for results, proposed budgets, changed checks and limits, and the [game overview](GAME-OVERVIEW.md). Not merged into dev; no CI or RTX 5060 result yet.
- 2026-12-22: `transfer/claude-v019-final-integration` holds the playtest hotfix candidate for Roman's Windows retest: blocking fixes, visual polish and test mode. See the [hotfix report](worklog/2026-12-22/PLAYTEST-HOTFIX.md) for results, limits and test changes to review. Not merged into dev; no CI or RTX 5060 result yet.
- Ready for Codex to integrate: `transfer/claude-v019-world-art` has the v4 world art and a functional interface candidate (`?ui=v19`, QA/DEV only; Roman approved the landscape look and UI direction on 2026-12-22). Start with the [integration pack](worklog/2026-12-21/V0.19.0-INTEGRATION-PACK.md): KTX2, forest cost, rock colliders, grips, UI legibility and biome map. See the [handoff worklog](worklog/2026-12-21/V0.19.0-UI-CANDIDATE-HANDOFF.md). It also holds the [landscape art](worklog/2026-12-21/V0.19.0-LANDSCAPE-ART.md) for ground, horizon, coast, sky proposal and Development Island: QA/DEV only. Its textures fit the memory budget only as KTX2.
- Local environment integration candidate combines coastal composition, Claude V2 and Antigravity KTX2 through `4eb713e`. It remains QA/DEV-only and has not been pushed. Final headed RTX 5060 QA passed 15/15 with 7/7 compressed textures. Screenshots, measurement limits and integration details are recorded in [Unified environment QA](worklog/2026-12-21/UNIFIED-ENVIRONMENT-INTEGRATION.md). Roman's visual approval and final asset exports remain pending.

- Published baseline: v0.19.0. v0.20 is in development; its release requires Roman's authorization.
- CP01: startup recovery implemented; visual/performance limitations and optional further profiling remain in the validation records.
- CP02: movement and physics integrated. Some manual pointer-lock and presented-frame checks remain limitations.
- CP03: eight viewmodel prototypes are owner-approved in QA/DEV, including the hunting bow, field spear and salvage revolver with authored animations. Roman's approval is recorded in Claude's commit `06d94c6` and the [weapons worklog](worklog/2026-12-20/V0.19.0-CP03-B-WEAPONS.md). Claude's source and approval commits were cherry-picked in order onto dev as `dd5ea6d` and `ffe3d70`, preserving the latest CP05 and quick-CI history. Windows headed-Chrome QA on RTX 5060 passed bow 12/12, spear 11/11 and revolver 12/12 with ANGLE/D3D11 and no console errors; details and local evidence paths are in [CP03 Windows QA](worklog/2026-12-21/CP03-WINDOWS-RTX5060-WEAPONS.md). The integrated prototypes remain QA/DEV-only and absent from the ordinary production build. Quick CI #388 on `1cf3718` completed successfully, including validation and production builds. Full subsystem QA, Tech Tree and other long checks were skipped by the configured Quick CI routing and are not counted as passes. Shotgun, limb flex and spear throw remain outside the approved prototype scope.
- CP04: spatial audio integrated; Mac and Windows functional QA reported. Owner listening approval is still needed unless a newer record says otherwise.
- CP05: harvesting feedback and CP03 integration are in the shared history from `191b6e3`. The 2026-12-20 worklogs record harvest yield/feedback QA and the follow-up interaction-target visibility regression fix. Ancestor visibility is now included in crosshair target and occluder selection. Do not claim swing-apex synchronization with CP03 prototypes because those prototypes remain QA/DEV-only and authored contact timing is not wired into production gathering.
- CP06: onboarding and progression are present at `e31f998` and included in descendants. Local final validation recorded 927 passed / 1 skipped plus Windows RTX 5060 QA. GitHub CI #385 at docs descendant `960bf34` was still running when the fast-CI routing change superseded it. The CP06 progression, starter-shore, survival and death/respawn jobs had passed; Tech Tree failed during Playwright system setup before assertions because the Ubuntu 26.04 Microsoft apt repository returned HTTP 403. This is an environment setup failure, not a Tech Tree assertion result. Do not count running, skipped or cancelled material shards as passes.
- CI routing: ordinary `dev/**` pushes now default to Quick CI, TypeScript, unit/necessary checks and the immutable production build. Automatic long subsystem QA can be restored by setting the single repository Actions variable `TIDELAND_AUTO_DEEP_QA=true`. Manual Subsystem and Full Release QA, pull-request routing, `main`, and release gates are unchanged. Skipped jobs remain explicitly skipped, never passed. See [CI infrastructure](CI-TEST-INFRASTRUCTURE.md) and the routing tests.
- CP07: a shared Three.js disposal policy now handles reference-counted textures by material owner, deduplicates ordinary GLTF texture disposal and preserves transferred/shared textures. World replacement teardown is isolated in `src/app/worldSessionLifecycle.ts`. The deterministic synthetic lifecycle check measured one lingering cached texture ref before and zero after. Full unit suite passed 954 with one existing skip, TypeScript and production build passed. Details are in [`CP07-RESOURCE-OWNERSHIP.md`](worklog/2026-12-21/CP07-RESOURCE-OWNERSHIP.md). This is not a GPU-time/FPS measurement; pending CI and release QA are not implied by local validation.
- CP08 is closed as a diagnostic checkpoint only. On base `6a0c1b6`, six Test World load/teardown cycles on Windows RTX 5060 showed stable renderer and shared-texture counts after warm-up; exact-candidate Full Release QA was not dispatched because `gh` CLI is unavailable. The owner deferred release for visual improvement. The M-key map redesign is recorded in [CP08 map worklog](worklog/2026-12-21/CP08-MAP-REDESIGN.md); screenshots and raw browser results remain in ignored local `test-results/map-redesign/`. Full Release QA, release preparation and publication remain pending.

## Work and handoffs

### World composition — local QA/DEV candidate

The isolated Windows worktree adds five deterministic coastal compositions, collision-aware placement and trail connectors while retaining the map, saves and opt-in showcase. RTX 5060 headed QA passed gathering, container blocking, waypoint, save/reload and teardown. Evidence and performance limitations are recorded in [World Composition & Exploration](worklog/2026-12-21/WORLD-COMPOSITION-EXPLORATION.md). The short callback samples suggest extra scheduling cost; native RAF was capped near 165 Hz. Production activation and a repeated performance review remain owner decisions. No push was made.

### Coastal gameplay integration — local review

Roman approved the coastal visual direction. The isolated Windows integration preserves the map redesign and keeps the showcase QA/DEV-only. It adds instanced industrial dressing, temporary colliders and an optional asset-pack interface. Production activation needs separate approval. See [integration evidence and limitations](worklog/2026-12-21/COAST-GAMEPLAY-INTEGRATION.md). Headed RTX 5060 QA passed resource gathering, container blocking, map waypoint, save/reload and toggle cleanup. No original player saves were used or modified.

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
QA-only original vegetation (spruce, pine, fir, oak, birch, bush, fern, juniper, marram, seagrass, stump, log, twigs), rocks (pebbles, 2 boulders, sea cliff, strata) and 7 PBR ground/bark/rock materials, each with 3 LODs, staged by `envArtShowcaseForTest` in coast, forest-clearing and rocky-slope compositions. Details, measurements and limits: [`V0.19.0-ENVIRONMENT-ART.md`](worklog/2026-12-21/V0.19.0-ENVIRONMENT-ART.md). Not integrated. The texture set exceeds the 32 MiB budget and must be reduced before integration.

## New chat prompt

```text
Pracujeme na Tidelandu. Na GitHubu otevři větev
dev/v0.20.0-world-survival-overhaul v rsvora-bit/Tideland. Přečti docs/CHAT-HANDOVER.md, AGENTS.md,
CLAUDE.md, aktuální roadmapu a plán v0.20. Ověř aktuální HEAD, poslední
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

## Final integration follow-up (2026-12-21)

Candidate base `22587f29faf797df0648ef47205bf546073d8fd2` received Antigravity commits `503382313d7d77da73bba48aeb7461c9be21c831`, `2178608da0cecaa81dc2d4a7e09e2271185a0595` and `97b31ae6bf3abbcb52317d27c13c011547ee2c71`. The V3 foliage/packed-material path was retained during manual conflict resolution. A QA/DEV-only Testing Mode bridge now applies the four sky/weather presets through a dynamic import, keeping the module out of production output. TypeScript and QA/production builds passed. Unit tests remain blocked by `ReferenceError: readFileSync is not defined` in `tests/unit/rendering/environment-asset-profile.test.ts`. RTX-headed QA and matched screenshots remain outstanding because no RTX browser session was available. Details are in [`V0.19-FINAL-INTEGRATION-FOLLOWUP.md`](worklog/2026-12-21/V0.19-FINAL-INTEGRATION-FOLLOWUP.md). Current local integration branch is `integration/codex-v019-final`.

## World art and UI concepts (2026-12-21)

Branch `transfer/claude-v019-world-art` (from dev `c1cd6e9`, not merged) holds the v4 set: vegetation, rocks and ore nodes, animated animals, stations, building pieces, items, icons, first-person gloves and interactive UI concepts. All of it is QA-only. Integration steps, ID mapping, measurements and open limits: [worklog](worklog/2026-12-21/V0.19.0-WORLD-ART.md). Roman approved the landscape look and UI direction on 2026-12-22. The QA forest is now within the CP02 budgets with originals suppressed; the camp scene was not measured again.

## Final v0.19 integration (2026-12-22)

Branch `transfer/claude-v019-final-integration` (base `eab9e6ca`, not merged) is the current v0.19 candidate. It puts the V4 art into production, fixes floating rocks, startup, benchmarks, aiming through planks and Czech prompts. Results, limits and open items: [final integration](worklog/2026-12-22/V0.19.0-FINAL-INTEGRATION.md) and [visual coverage audit](worklog/2026-12-22/V0.19.0-VISUAL-COVERAGE-AUDIT.md). Waiting for: owner approval, an RTX run and CI. Gemini's audit is [compared here](worklog/2026-12-22/GEMINI-AUDIT-COMPARISON.md). Next: Roman tests on Windows with [this checklist](worklog/2026-12-22/WINDOWS-TEST-HANDOVER.md).

## v0.21 stage T (2026-12-28)

Ballistics (`d3edd3f5`) and the fighting of people (`src/combat/ai/`) are on `dev/v0.21.0-survival-2`. Results, limits and changed test setups: [integration notes](v0.21/INTEGRATION.md). v0.21 is not released; the owner's playtest on Windows and the Full Release QA are open.
