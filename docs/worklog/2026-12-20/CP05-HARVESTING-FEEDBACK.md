# CP05 — harvest camera feedback and yield QA

## Implementation

On top of CP05 tree-fall dust commit `5bea757268a26f2dca9b45edcc99efd7039a370f`, added a brief FOV pulse to successful tool hits on trees and ore nodes. The pulse is routed through `FirstPersonProjection`, lasts 160 ms, and is capped at a subtle amplitude. It is suppressed and cancelled when `cameraShake` is disabled or `prefers-reduced-motion: reduce` is active. Failed gathers and non-tool pickups do not trigger it. No save, yield, collision, world generation, or CP03 asset/animation data changed.

Added the standalone `npm run test:harvesting` browser QA. In an isolated test world it verifies rock-tool yields for every resource kind and confirms the live camera pulse and reduced-motion behavior. Existing simulation tests continue to cover weak-spot bonuses. The current harvest call still precedes CP03 authored swing timing. Tune the 160 ms event against Claude's current prototype after it is available.

## Validation

- `npm ci --cache T:\npm-cache`: passed.
- Targeted unit suite: **15/15** passed across camera projection, gather yield parity, tree-fall particles, gathering feedback, and interaction targeting.
- Full `npm test`: **897 passed, 1 skipped** (113 files, 898 tests).
- `npx tsc --noEmit`: passed.
- Production build and `VITE_TIDELAND_QA=1` QA build: passed. Vite retains its existing large-chunk advisory.
- Browser harvesting QA: **10/10** passed in headed Chrome on `ANGLE (NVIDIA GeForce RTX 5060, Direct3D11)`, seed `731942`. Baseline rock-tool yields matched 18 wood/tree, 35 driftwood, 14 stone, 8 metal ore, 6 sulfur ore, 2 HQ metal ore, 25 fiber, and 4 berries. Camera pulse observed `90.00° → 90.29° → 90.00°`; reduced-motion mode held at `90.00°`.
- No performance benchmark was run.

## Evidence

Ignored local artifacts are under `test-results/cp05-windows-rtx5060/`, including `harvesting-feedback.json` and `harvesting-feedback.png`. QA server shut down after capture.

## CP03 dependency and remaining checks

No Claude worktree, CP03 asset, or viewmodel file was edited. Swing-apex alignment remains pending the current Claude prototype. Existing target selection and occlusion are covered by `interaction-system.test.ts`; a broader manual/browser pass across structure, station, and item prompts remains a CP05 integration check before release.
