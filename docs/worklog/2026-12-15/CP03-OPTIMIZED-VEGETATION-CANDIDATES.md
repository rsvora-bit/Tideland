# CP03 optimized vegetation candidates

Status: **assets recovered and provenance-verified locally; exact-build browser capture pending**.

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
- `npx vitest run tests/development-material-manifest.test.ts` — 6/6 PASS.
- JSON parsing for selection and both source manifests — PASS.
- `git diff --check` — PASS before the new report was added.

This verifies the local files and manifests only. It does not prove that the browser rendered those new output hashes. The older `48f0c4f` gallery showed a tree candidate counter of 251,493 and is explicitly marked historical/invalid for these 80k outputs. Fresh captures must identify the committed source SHA and show the actual candidate counts before Roman's visual review.

## Next validation

After the candidate bundle is committed, run the production and QA builds against that exact SHA. In a headed Chrome session on Apple M5 / ANGLE Metal, capture Original and Candidate for each asset with the same seed, position, camera orientation/FOV, time, weather, resolution and preset; capture close, medium and distant views. Record the QA build SHA, all renderer settings, candidate count and browser errors. Run the existing Development Island vegetation QA on the same SHA, including reset, exit and save/settings isolation. Keep Pointer Lock acquisition separate if the automation host still returns the documented `WrongDocumentError`.

No owner visual approval or full-world acceptance has happened yet.
