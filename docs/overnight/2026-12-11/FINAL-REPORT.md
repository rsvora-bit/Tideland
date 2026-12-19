# Tideland v0.17.0 — Overnight World Overhaul report

Report status at 2026-12-12 09:26 CET: **WAITING / REVIEW REQUIRED**. CI #236 material QA is still running; this report does not mark v0.17.0 ready or authorize publication.

## Repository and commits

- Branch: `dev/v0.17.0-world-overhaul`.
- Starting HEAD: `1747697d5176f6f8d5408b8fd78f2f82917adb40`.
- Public reference remains v0.16.0, `6a8b66efd501abdfd157e0f6843e33960fa7e595`.
- Remote HEAD before the latest local work: `c3a80c1c0d857c794f2822a59561a31a5da21cbf`.
- Local source follow-up: `db00689eb93a3dcf1ac1a43d62ece2d57b0921ad` corrects the Development Island Forest fixture. It has passed the focused and full local checks listed below but has not yet been pushed because CI #236 is still running. Recheck remote HEAD and the complete #236 result before pushing.
- Overnight commits created so far:
  - `8aaa698d82dfb45b87f73e262a32d9150c8a8293` — start overnight tracking.
  - `1df8e11872de54cbc67c3f0ff8a93dc76ca5267f` — enable Metal-backed CP28 parity.
  - `7008176808225f97707a4879614172a5a78fe346` — CP28 material identity/collision QA.
  - `d7dd9b1dafedcc7e880c729ca96175ebd05006df` — CP28 matched geometry assertions.
  - `5e1f022d5c1a8974f1eeea99ab25ffc8c47cc2d4` — CP28 parity report.
  - `401876419fb15853c102a6bd16a4617ff2ad50fd` — CP29 KTX2 pilot.
  - `15969ed93537a9b6991b13c8f278bfdf4e49b28c` — CP30 rock materials.
  - `d5ef58860f45940648bc13d200d1a8016252b00e` — CP31 soil materials.
  - `d4c23e7f116fe75e3e06ec2688f97d1881199d23` — CP32 fern_02 LOD pilot.
  - `c3a80c1c0d857c794f2822a59561a31a5da21cbf` — CP32 evidence/docs.
  - `58798f92d216b5ea5c337b03ba360bd3f930086a` — model inventory and integration gates (local docs commit).
  - `db00689eb93a3dcf1ac1a43d62ece2d57b0921ad` — dry temperate Development Island Forest fixture (local source commit).
  - `51ea968687e3ae3a6721a564a2d7fdcc0b3e0ebb` — overnight report, draft release notes and QA stage documentation (local docs commit); clean production screenshot build fingerprint.

## Work completed by area

### CP28 — legacy rock parity and geometry

Exact v0.16.0 and candidate comparison passed on three deterministic seeds in headed Chrome using the Apple M5 Metal backend. Resource node identities/positions, rock and cliff placements/transforms, collider envelopes and model counts remained compatible. Geometry/collision QA passed. Original/candidate geometry evidence is documented in [01-rock-parity.md](01-rock-parity.md); large evidence is outside Git under `../../outputs/overnight/2026-12-11/01-rock-parity/`.

### CP29 — KTX2 foundation

Integrated the two already-approved source IDs, Poly Haven `rock_01` and ambientCG `Ground085`, with 18 actual KTX2 maps across three channels and three sizes. M5 ASTC transcode/upload, fallback, cache sharing and disposal were verified locally. Do not interpret this as a 75-material library.

### CP30–31 — Development Island surface candidates

Ten selected CC0 surface IDs are available through the shared Development Island material system: the original `rock_01`/`Ground085` pilots, five selected rock materials, and three selected soil materials. The new families remain candidates and have not been enabled in ordinary worlds. Browser material QA covered preset/size selection and matched camera conditions. CP30 CI had one unresolved material-scope failure at run `48881425829`; a later full material run on CP31 passed at `48882767124`. The original failed log was not available anonymously, so its root cause remains unconfirmed.

### CP32 — fern_02 pilot and layout correction

Integrated only the selected Poly Haven `fern_02` CC0 model as an isolated Development Island pilot. The model has four deterministic LODs (6,232 / 3,116 / 2,274 / 1,242 triangles per instance), source-derived alpha and PBR maps, and three matched test placements. No ordinary-world foliage, tree IDs, colliders, resource behavior, saves, world generation or gameplay balance changed.

Visual QA exposed a submerged Forest zone. Commit `db00689` moved only the Development Island's Forest sample/camera to dry `TEMPERATE FOREST` terrain, bumped the fixture/camera layout version to 2, updated the map marker, and added terrain/biome and browser regressions. Seed 731942 and the terrain generator are unchanged. The clean-browser QA passes; however, surrounding legacy tree/grass meshes still overlap the small fern sample, so owner-quality visual acceptance remains pending. A clean production build at report commit `51ea968` produced matched screenshots and a labeled contact sheet outside Git at `../../outputs/overnight/2026-12-11/05-vegetation/material-qa/clean-51ea968/`.

### Structures, rendering and integration

The audit inventoried 31 existing renderable GLBs and 31 collision proxies. No additional structures or props were sourced or integrated. Existing R1–R5 previews remain reversible Development Island candidates; whole-world Apple M5 profiling and owner visual approval remain outstanding. No candidate family has been rolled into ordinary worlds. See [06-structures-and-props.md](06-structures-and-props.md), [07-ocean-and-rendering.md](07-ocean-and-rendering.md) and [08-world-integration.md](08-world-integration.md).

## Apple M5 performance evidence

Visible Chrome 158 reported `ANGLE (Apple, ANGLE Metal Renderer: Apple M5, Unspecified Version)`, High preset, 1920 × 1080, DPR 1, seed 731942 and VSync enabled. Three standard Quick and three standard Cinematic runs each completed all six scenes. Mean FPS was approximately 60.00; mean frame interval approximately 16.667 ms; p95 interval was 18.5–18.7 ms; 1% lows were 53.37–53.47 FPS. Exact records and screenshots are under `../../outputs/overnight/2026-12-11/09-mac-performance/`.

The benchmark records animation-frame timing, VSync and renderer class `hardware-unverified`; it did not use a GPU timestamp query and reports the refresh cap as “Refresh-capped or unknown.” These runs prove standard-length flow on this M5 browser setup, not uncapped GPU performance, a material improvement, or a valid comparison with v0.16.0/RTX 5060.

## Local checks

Latest source SHA `db00689`:

- `npx vitest run tests/unit/world/developmentIsland.test.ts` — PASS, 6/6.
- `npm test` — PASS, 71 files / 663 tests.
- `npm run build` — PASS; Vite reports the existing large main-chunk advisory.
- `npm run test:development-vegetation` against headed production preview on Apple M5 — PASS: dry temperate biome, model load, all LOD thresholds, Original restore, save/settings isolation, reset, safe exit and no unexpected browser errors. Local Playwright host reported `WrongDocumentError` on physical Pointer Lock, so optional hardware lock acquisition was skipped; real F3 and click behavior still ran.
- `npm run verify:fern-02` — PASS: source/output hashes, dimensions, GLTF buffers, channels and four LOD triangle totals.
- `npm run test:development-material-assets` — PASS on the prior CP32 source baseline; verifies 10 surface IDs and 18 KTX2 maps.
- `npm run test:assets:world` — PASS on the prior CP32 source baseline; 31 GLBs, proxies and LODs.
- `node scripts/verify-release-metadata.mjs` — PASS; metadata remains at public v0.16.0 / EA-16.0.
- `npm audit` and `npm audit --omit=dev` — PASS, zero advisories on the installed dependency tree.
- `node --test scripts/verify-version-archive.test.mjs` — PASS, 1/1 archive-identity fixture test. This is not the full Historical Archive & Compatibility QA.
- `git diff --check` — PASS before the latest docs were finalized; rerun before commit.

## CI and release gates

- CP32 CI [#48948035969](https://github.com/rsvora-bit/Tideland/actions/runs/48948035969) validates pushed SHA `c3a80c1`. Validate, both Save matrix jobs, World Island QA, Interface QA, and Rendering QA passed. Material Development Island QA was still running at 09:26 CET; `archive-build-qa` was skipped by the development branch route. Do not push until this run finishes and its material result is evaluated.
- CP28 integration [#48948035911](https://github.com/rsvora-bit/Tideland/actions/runs/48948035911) — geometry and collision passed.
- No CI result applies to local SHA `db00689` until it is pushed and its own run completes.
- The complete Historical Archive & Compatibility QA was not run; CI skipped it. No original player saves were available for isolated load/save/reload checks. No original save or saved setting was changed; the targeted browser run verified storage byte equality with a synthetic isolated slot.
- No paid services, new external asset IDs, new release, version bump, tag changes, Pages deployment or ordinary-world candidate promotion occurred.

## Scope estimate and remaining work

Estimated **about 35%** of the original World Overhaul scope is complete, based on the planned work packages and approval gates, not on the number of passing tests. The ten material IDs equal about 13% of the approximate 75-material target; geometry compatibility, the shared KTX2/material pipeline, early surface families and one foliage pilot make up the rest of the completed foundation. Structures/props, most vegetation families, snow/ice/biome blends, whole-world rendering rollout, representative uncapped performance and final integration remain substantial work.

Required next steps:

1. Recheck CI #236 to completion and document whether the material job passed. Do not count the skipped archive job as passing.
2. Verify remote HEAD is still `c3a80c1`; if so, push the reviewed local follow-up/report as a normal fast-forward and inspect the new exact-SHA CI. If the remote advanced, stop and inspect before integrating anything.
3. Give Roman the clean-51ea968 fern A/B sheet and obtain visual feedback; the current samples need more exposure from surrounding grass/trees before approval.
4. Continue only exact IDs already selected in the asset register, keep all candidate families disabled in ordinary worlds, and fill remaining report packages with actual work/evidence.
5. Before any v0.17.0 release, run full Archive & Compatibility QA, isolated real-save-copy migration/load/save/reload, multi-seed world QA, final exact-SHA mandatory CI, and all owner/technical lead approval gates.

## Public release readiness

**NOT READY.** The branch contains useful, locally verified foundations, but local commit `db00689` has no CI result yet, CP32 material CI was still running at drafting time, archive QA and original-save validation remain outstanding, and visual approval is pending. Public v0.16.0 remains unchanged.
