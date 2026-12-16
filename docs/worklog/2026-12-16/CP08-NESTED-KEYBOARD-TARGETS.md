# CP08 nested keyboard targets

## Change

Gameplay input previously tested only the exact `keydown` event target against the interactive selector. A nested span or SVG icon inside a control can be the target and fail that check, allowing gameplay handling to cancel native keyboard behavior. `shouldIgnoreGameplayKey()` now uses `Element.closest()` for interactive ancestors, including editable descendants. Global F1/F3/F4/F10 developer shortcuts remain available.

## Validation

- `npx vitest run src/input/Input.test.ts`: 3/3 passed (nested interactive descendant, global developer shortcuts, ordinary targets).
- `npm test`: 779/779 tests across 90 files passed.
- `npm run build` and `VITE_TIDELAND_QA=1 npm run build`: TypeScript and production/QA Vite builds passed; existing large-chunk advisory remains.
- Exact QA bundle manifest: 789 files verified for commit `8e08434b4e2a8470652647d403b1eb08934a2d8c`.
- Headed Chrome / ANGLE Metal gallery QA on exact SHA reported Apple M5 and passed all gallery checks: all 61 candidate materials loaded/uploaded, all 199 candidate textures released, reset/exit and save/settings isolation, no browser/page errors. The host rejected Pointer Lock acquisition/reacquisition with `WrongDocumentError`; that subcheck remains skipped.
- An initial headless SwiftShader invocation closed before gallery readiness; it was not counted as a pass and was replaced by the headed hardware run above.
- `git diff --check`: passed.

This supplements the exact-SHA M5 gallery QA at `69fb41b` and `8e08434`, which verifies native Space activation on the actual gallery button. The new helper-specific test covers the nested-target case without changing the product DOM. No changes were made to Pointer Lock behavior.

## Remaining

The CP03 distant foliage impostor pilot remains blocked by unavailable offline asset tools (`blender` and `gltfpack` were not found). No atlas was fabricated. Pointer Lock still needs ordinary user-operated Chrome verification because the automation host reports `WrongDocumentError`.
