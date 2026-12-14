# CP02 macOS performance foundation — validation record

Date: 2026-12-14 (Europe/Prague)
Source commit: `fd674d3aa5a6cd0305244594ce9ed2a983af16f9` plus uncommitted CP02 patch
Required prerequisite: CP01 exact-SHA CI #342, [run 49378114723](https://github.com/rsvora-bit/Tideland/actions/runs/49378114723), not yet complete at this update.

## Changes reviewed

- InstancedMesh cleanup distinguishes owned instance resources from shared geometry/material resources.
- `shadowDepthGuard` detects stale shadow uniform texture references while preserving alpha-tested shadow maps and custom depth/distance materials. A custom depth material must not suppress cleanup of an unrelated shared default distance-material path.
- `GpuTimerQuery` polls WebGL2 disjoint timer queries asynchronously, bounds pending/history samples, handles context loss, and reports unsupported hardware without fabricating a value.
- F3/Shift+F3 diagnostics show RAF and GPU timings separately and label Three.js object counts as resource counts, not VRAM.
- Lifecycle QA verifies context-loss support exists before claiming a real loss/restore run and records renderer, graphics settings, camera, draw calls, triangles and resource counts.

## Local validation

- Focused CP02 tests: **12/12**.
- Complete unit suite: **86/86 files, 749/749 tests** (twice after the final CP02 diagnostics additions).
- `npx tsc --noEmit`: pass.
- Production build (`VITE_TIDELAND_QA=0`): pass; existing large-chunk advisory remains.
- QA build (`VITE_TIDELAND_QA=1`): pass; existing large-chunk advisory remains.
- Production QA-bridge exclusion in visible Chrome: pass.
- `git diff --check`: pass before latest CP03-only additions.

## Apple M5 lifecycle evidence

Fresh QA build was run in visible Chrome 158 using `ANGLE (Apple, ANGLE Metal Renderer: Apple M5, Unspecified Version)`, macOS host, device pixel ratio 1, anisotropy 16. This is hardware accelerated; it is not SwiftShader. The second, enhanced run completed **10 alternating Test World / Development Island cycles**, with normal save/reload, Development Island reset, F3 and Shift+F3, actual `WEBGL_lose_context` loss and successful restoration. Protected-save isolation passed byte-for-byte. The run recorded **0 page errors, 0 console errors and 0 failed requests**.

After warm-up, Test World geometry/texture drift was **0/0** and Development Island drift was **0/0**. Test World had an initial one-geometry difference versus the earliest sample, which disappeared in steady state; no texture drift occurred. Scene mesh/instance counts returned to their expected values. GPU timer queries were supported and valid: 120 samples, p50 15.27 ms, p95 21.07 ms, 0 disjoint, 0 dropped and 0 lost samples. These measurements describe the QA scene and are not a game-wide performance claim.

The recorded RAF sample (600 frames; average about 28.57 interval samples/s, p95 frame interval 135.20 ms) includes browser automation, lifecycle transitions, screenshots and context-loss work, so it is **not** representative FPS and must not be used as an improvement/regression claim. No matched baseline-versus-patched performance comparison has yet been made.

Evidence, intentionally ignored by Git:

- `test-results/cp02/mac/lifecycle-soak.json`
- `test-results/cp02/mac/lifecycle-soak-progress.json`
- `test-results/cp02/mac/context-restored.png`
- `test-results/cp02/mac/f3-compact.png`
- `test-results/cp02/mac/shift-f3-diagnostics.png`
- `test-results/cp02/mac/lifecycle-final.png`

The current JSON identifies the candidate as `fd674d3…-dirty` because CP02 was not yet committed. Rebuild and repeat the harness on the exact final CP02 SHA before calling its browser evidence exact-commit evidence.

## Remaining gate

Do not push CP02 until all required checks in CP01 CI #342 finish successfully. If they pass, commit CP02, build from that clean commit, repeat the lifecycle harness, verify the remote SHA immediately before the normal fast-forward push, then inspect the new exact-SHA CI. Do not claim CP02 acceptance while required CI remains queued or running.
