# CP05 — decoded texture memory estimate

Status: locally implemented and validated; not yet remotely integrated. This correction was carried as commit `45369cf` on top of the corrected CP04 remote candidate `11cc19c` (equivalent implementation commit was tested as `5d9edb6` before the documentation-only CI correction).

The Development Island telemetry previously estimated all maps at the requested square resolution and approximated a full mip chain with a 4/3 multiplier. That undercounts non-square decoded images and assumes identical dimensions. The shared estimator now reads decoded image width/height, sums each actual mip level down to 1×1, and multiplies the decoded pixel total by four bytes per RGBA8 texel. When decoded image dimensions are unavailable, it uses the requested resolution as a square fallback. The cache's memory estimate remains an estimate of decoded RGBA allocations, not measured physical VRAM; KTX2 compressed payload bytes remain separately reported.

Regression coverage asserts the expected memory estimate for the actual decoded 512×1024 Jolcham image across all three maps.

## Validation on Node 22 / Apple Silicon

- `npm ci`: passed, 0 vulnerabilities.
- Focused `src/rendering/developmentMaterialVariants.test.ts`: **18/18 passed**.
- Full suite on the combined CP04+CP05 local candidate: **762/762 tests across 87/87 files passed**.
- `npx tsc --noEmit`: passed.
- `npm run build`: passed; existing >500 kB chunk advisory remains.
- `scripts/verify-ktx2-bundle.mjs`: passed.
- `scripts/check-no-qa-bridge.mjs` against the production preview: passed; no bridge and no console/page errors.
- `git diff --check`: passed before this documentation update.

## Gate

Do not push CP05 while required CP04 Actions run #348 is active. CP04 is currently at remote `11cc19c74f4c7ba45f2e1bb622d23e8b8da24677`; run [#348](https://github.com/rsvora-bit/Tideland/actions/runs/49555425102) is pending. The memory estimate does not change texture data, actual GPU allocation, rendering, saves, world generation, or production material selection. No material is promoted into normal gameplay.
