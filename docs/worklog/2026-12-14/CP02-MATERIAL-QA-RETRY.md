# CP02 material QA retry

Status: local fix validated on Apple M5; exact-SHA GitHub CI pending.

## CI failure

The CP02 commit `11d71dc750876598991407fc6e6a780a85ded8d0` was tested by [Actions run 49392894526](https://github.com/rsvora-bit/Tideland/actions/runs/49392894526). The run completed with 21 successful jobs, the Material QA shard 1 failed, the honest CI summary failed because of that required shard, and two conditional jobs were skipped. The failed shard completed its assigned dry material captures, then timed out after 30 seconds in `captureWet` while waiting for the candidate material load. The old wait accepted decoded dimensions but did not wait for renderer upload completion, and emitted no failure-state diagnostics.

## Fix

`scripts/qa/rendering/development-island-qa.mjs` now waits for all expected candidate maps at the requested 2048 resolution and requires their renderer upload callbacks to complete before capturing a wet scene. It uses a bounded 60-second timeout and, on failure, prints the material state, upload state, requests and browser errors. Assertions remain strict; no material coverage or checks were removed.

## Local validation

- Project Node.js 22.24.0; Chrome 158 on Apple M5, ANGLE Metal renderer; visible 1920×1080 browser.
- `node --check scripts/qa/rendering/development-island-qa.mjs` — passed.
- `npm run test:development-material-assets` — passed; 334 selected surface variants across 55 materials, 18 KTX2 variants verified.
- `VITE_TIDELAND_QA=1 npm run build` — passed, with the existing large-chunk advisory.
- Focused `development-island-qa.mjs --scope=material` for `rock-01` — passed in 41.9 seconds. It completed Low/Medium/High/Ultra A/B, 512/1024/2048 WebP, KTX2 transcode, missing-map fallback, cache/disposal and reset checks, and both dry and storm captures. The run recorded `capture-manifest.json` with `complete: true`; no browser/page errors. Evidence: `/tmp/tideland-cp02-rock01-fixed/`.

The browser reported `WrongDocumentError` on Pointer Lock acquisition, so that environment-specific acquisition check was skipped by the existing QA path and is not reported as passed. This focused local run verifies the affected material wait; the full required GitHub CI remains the acceptance gate.

## Next step

After the scoped commit is pushed, verify its exact-SHA CI. Do not push the local CP03 backlog until required CP02 checks pass.
