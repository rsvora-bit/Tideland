# CP03 vegetation three-seed browser QA

Status: locally validated on exact source commit `a61afb9d77ea222a9d31ebc65e3817c88b94edd4`; visual candidate approval and ordinary-world canopy-shadow/impostor work remain open.

Ran `scripts/qa/rendering/tree-culling-qa.mjs` once each for seeds `731942`, `314159` and `42`, in fresh headed Chrome 159 browser sessions on Apple M5 / `ANGLE (Apple, ANGLE Metal Renderer: Apple M5, Unspecified Version)`. All three JSON records identify exact build commit `a61afb9…`, world revision 6, 1,500 deterministic trees and zero browser/WebGL errors. The test exercised F3/Shift+F3 diagnostics, 64/128/256 m spatial-cell evaluation, all four graphics presets, authored tree LOD batches, climate-specific instanced rocks, harvesting, falling-tree visibility and post-fall instance removal.

| Seed | Spatial cells (128 m) | Visible trees / candidate count at final snapshot | HIGH tree LOD counts | ULTRA tree LOD counts | Draw calls / rendered triangles snapshot |
|---:|---:|---:|---|---|---:|
| 731942 | 397 | 303 / 473 | 9 / 55 / 392 | 19 / 78 / 475 | 231 / 2,003,807 |
| 314159 | 409 | 240 / 342 | 6 / 30 / 306 | 15 / 30 / 412 | 206 / 1,525,757 |
| 42 | 386 | 216 / 350 | 14 / 22 / 341 | 18 / 34 / 475 | 230 / 1,671,197 |

For all seeds, the QA also checked that LOD counts were nonnegative integers and covered the expected visible-tree count, tree instance counts matched visibility, five rock variants retained their instanced batches, and the harvested tree remained visible while falling and disappeared after settling. The captured draw/triangle values are one-time renderer snapshots, not comparative performance measurements. No FPS or performance gain is claimed.

Evidence (each seed has `vegetation-qa.json`, `fractured-outcrop.png` and `falling-tree.png`):

- `/Users/romansvora/.codex/worktrees/v018/Tideland-cp05-integrated-prep/outputs/day-sprint/2026-12-15/cp03-three-seed-metal/`

Limitations: this harness does not compare the same seed across repeated independent builds, does not verify AI line-of-sight parity, does not test save/reload, and does not acquire Pointer Lock. Those remain separate QA gates. Tree/shrub reduced-geometry candidates remain isolated pending Roman's visual approval. Ordinary-world alpha-canopy shadow parity and a distant foliage impostor pilot remain incomplete.
