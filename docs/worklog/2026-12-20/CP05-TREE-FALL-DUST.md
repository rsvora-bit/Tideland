# CP05 — tree-fall dust feedback

## Scope and implementation

Reviewed CP05 against `docs/V0.19.0-PLAYER-EXPERIENCE-PLAN.md` at base `6d78e7852626b22269fde8e57104d1ba36097b00`. Existing harvesting feedback, weak-spot markers, impact particles, tree-fall audio, depletion feedback, pickup notifications, and interaction targeting were already present. Pickup notifications originate in `GameSimulation.pickup()` and are forwarded through `GameApp`'s `onNotify` callback, so no duplicate pickup UI was added.

The missing CP05-B tree-fall dust cue is now emitted when a tree depletes. `ImpactFX` uses its existing 160-particle pool with a distinct earthy palette, lower lift/gravity, stronger drag, larger soft particles, and a short lifetime. No additional scene object, render pass, save field, world-generation change, or gameplay yield change was introduced. The existing tree-fall audio and fall simulation remain unchanged.

## Validation

- Node.js `v22.24.0`; `npm ci --cache T:\npm-cache` passed.
- Focused gathering, interaction, and dust tests passed: **6/6**.
- Full `npm test`: **888 passed, 1 skipped** (111 files, 889 tests).
- `npx tsc --noEmit`: passed.
- Production `npm run build`: passed, with the existing Vite large-chunk advisory.
- Explicit QA build (`VITE_TIDELAND_QA=1 npm run build`): passed.
- Headed Chrome / RTX 5060 tree-culling QA: passed. Renderer reported `ANGLE (NVIDIA, NVIDIA GeForce RTX 5060 (0x00002D05) Direct3D11 ...)`. Harvested-tree fall, settling, depletion removal, save/reload identity, and no browser/WebGL errors all passed. This is functional rendering QA, not a performance benchmark.

## Evidence

Actual QA screenshot and raw QA output remain local under ignored `test-results/cp05-windows-rtx5060/`, including `falling-tree.png` and `vegetation-qa.json`. No screenshot or generated build output is included in Git.

## Limits

The existing tree-culling script verified depletion/fall behavior on the RTX 5060. The dust plume's precise visual timing/appearance was additionally covered by deterministic unit tests, but no GPU timing or before/after performance measurement was taken. CP03 viewmodel code and assets were not changed.
