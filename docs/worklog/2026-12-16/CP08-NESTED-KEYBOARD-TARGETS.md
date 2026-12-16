# CP08 nested keyboard targets

## Change

Gameplay input previously tested only the exact `keydown` event target against the interactive selector. A nested span or SVG icon inside a control can be the target and fail that check, allowing gameplay handling to cancel native keyboard behavior. `shouldIgnoreGameplayKey()` now uses `Element.closest()` for interactive ancestors, including editable descendants. Global F1/F3/F4/F10 developer shortcuts remain available.

## Validation

- `npx vitest run src/input/Input.test.ts`: 3/3 passed (nested interactive descendant, global developer shortcuts, ordinary targets).
- `npm run build`: TypeScript and production Vite build passed; existing large-chunk advisory remains.
- `git diff --check`: passed.

This supplements the exact-SHA M5 gallery QA at `69fb41b`, which verifies native Space activation on the actual gallery button. The new helper-specific test covers the nested-target case without changing the product DOM. No changes were made to Pointer Lock behavior.

## Remaining

The CP03 distant foliage impostor pilot remains blocked by unavailable offline asset tools (`blender` and `gltfpack` were not found). No atlas was fabricated. Pointer Lock still needs ordinary user-operated Chrome verification because the automation host reports `WrongDocumentError`.
