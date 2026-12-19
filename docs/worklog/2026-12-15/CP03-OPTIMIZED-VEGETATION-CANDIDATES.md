# CP03 optimized vegetation candidates

Status: **assets locally validated; exact-build Apple M5 A/B browser QA passed; owner visual approval pending**.

## Candidate outputs

| Asset | Baseline LOD0 | Candidate LOD0 | LOD0 reduction | Baseline runtime geometry | Candidate runtime geometry | Candidate LOD0–LOD3 |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| `tree_small_02` | 299,997 | 83,831 | 72.1% | 20,488,491 B | 6,386,188 B | 83,831 / 54,489 / 31,911 / 16,503 |
| `shrub_01` | 156,012 | 79,998 | 48.7% | 6,337,481 B | 3,899,036 B | 79,998 / 43,998 / 26,247 / 11,199 |

These are geometry payload sizes and triangle counts, not total download size or GPU memory. Both use lossless `EXT_meshopt_compression` for the output geometry. The already approved Poly Haven CC0 source bundles, source texture maps, dimensions and source hashes are unchanged. The candidates remain available only through the Development Island Original/Candidate preview; ordinary-world model selection, world generation, node IDs, harvesting and collision proxies are untouched.

## Verification run

On the current local candidate tree, before a fresh exact-SHA build:

- `npm run verify:tree-small-02` — PASS; source GLTF SHA `3062a709…`, CC0, maps, paths and all four LODs verified.
- `npm run verify:shrub-01` — PASS; source GLTF SHA `c3bb3340…`, CC0, maps, paths and all four LODs verified.
- `npx vitest run tests/unit/materials/development-material-manifest.test.ts` — 6/6 PASS.
- JSON parsing for selection and both source manifests — PASS.
- `git diff --check` — PASS before the new report was added.

The asset-only verification above did not, by itself, prove that the browser rendered these output hashes. That gap is addressed by the exact-build matched browser QA below. The older `48f0c4f` gallery showed a tree candidate counter of 251,493 and remains historical/invalid for the 83,831-triangle LOD0 mesh itself (three preview instances display 251,493 triangles in total).

## Exact-build matched A/B QA

The original close/medium/distant comparison failed on a real transient: after teleports, the player's camera was still settling under gravity, and the same horizontal camera location differed vertically by 0.213 m between the original and candidate captures. The assertions were kept strict. The harness now waits for three consecutive stable camera samples, sets time/weather synchronously immediately before each snapshot, and asserts the exact game build, pose, canvas size, High settings, clear weather, time and LOD-specific triangle budget.

Headed `scripts/qa/rendering/development-island-qa.mjs --scope=vegetation` passed on QA build `e53eb2e3f61eaedf4429f0a4c812fd29c22a035f` in Chrome 159 on Apple M5 / `ANGLE Metal`, 1920×1080 at DPR 1, seed 731942, High preset, clear weather, 10:00. It produced 41 captures and six matched pairs (close/medium/distant for both assets); all paired build/camera/settings/environment and LOD assertions passed, with zero browser page/console errors. The host refused real Pointer Lock with `WrongDocumentError`; that was explicitly reported as a host/manual limitation, not treated as a Pointer Lock pass.

| Asset | Matched view | Candidate LOD | Candidate triangles across 3 instances |
| --- | --- | ---: | ---: |
| `shrub_01` | Close | 0 | 239,994 |
| `shrub_01` | Medium | 1 | 131,994 |
| `shrub_01` | Distant | 2 | 78,741 |
| `tree_small_02` | Close | 0 | 251,493 |
| `tree_small_02` | Medium | 1 | 163,467 |
| `tree_small_02` | Distant | 2 | 95,733 |

Gallery and structured data are local/ignored in `outputs/day-sprint/2026-12-15/cp03-vegetation-exact-e53eb2e/` (`index.html`, `vegetation-ab-contact-sheet.png`, `vegetation-ab-pairs.json`). The candidates remain visually unapproved and are not enabled in ordinary worlds.

## Next validation

After the candidate bundle is committed, rerun the exact vegetation QA if the asset or preview code changes. Run the existing Development Island vegetation QA on the same SHA, including reset, exit and save/settings isolation. Keep Pointer Lock acquisition separate if the automation host still returns the documented `WrongDocumentError`.

No owner visual approval or full-world acceptance has happened yet.
