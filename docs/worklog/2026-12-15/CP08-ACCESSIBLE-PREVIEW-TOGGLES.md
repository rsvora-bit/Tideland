# CP08 — Accessible preview toggle state

## Change

The whole-world material preview, Development Island material gallery, and selected static-prop preview are toggle actions. Their label and `data-active` state already changed at runtime, but they did not expose the active state through `aria-pressed`. Assistive technology therefore could not distinguish a visible candidate preview from its restored Original state.

The three controls now initialize with `aria-pressed="false"`, report `true` only while active, and return to `false` after hide/reset. Development Island reset also explicitly resets the static-prop toggle state. QA asserts both transitions without changing rendering or preview behavior.

## Validation

- Exact working-tree build: QA build (`VITE_TIDELAND_QA=1`) passed before browser execution; production `npm run build` passed afterwards. The existing Vite chunk-size advisory remains.
- `node --check scripts/qa/rendering/development-island-qa.mjs`: PASS.
- `git diff --check`: PASS.
- Focused Vitest: 3 files, 23 tests passed (`developmentIsland`, development material manifest, vegetation spatial).
- Full `npm test`: 87 files, 765 tests passed.
- Headed Development Island QA `--scope=gallery` on Chrome 159 / `ANGLE (Apple, ANGLE Metal Renderer: Apple M5, Unspecified Version)`: preview open/close state assertions passed; static props on/off assertions passed; 61 material candidates loaded and rendered; candidate resource references returned to zero on teardown; original save and settings storage remained byte-for-byte unchanged; no browser console/page errors.
- The QA harness reported `WrongDocumentError` while requesting Pointer Lock and explicitly skipped those checks. This is not a Pointer Lock pass; the ordinary user-operated verification remains open.
- A prior headless SwiftShader invocation was terminated when Chromium closed during the long gallery scenario. It is not counted as a pass. The headed hardware run above is the relevant successful result.
- Ordinary production QA-bridge check: PASS when run through the preview server.

## Evidence and scope

Browser evidence is under the ignored local directory `test-results/development-island-gallery/`, including `00-main-menu.png`, `construction-static-prop-candidates.png`, `construction-sand-rock-lod3-distance.png`, `material-family-review-all-candidates.png`, and `capture-manifest.json`. No screenshot artifacts were added to Git.

This change only synchronizes accessibility state for existing controls. It does not change candidate availability, world generation, graphics settings, saves, normal-world materials, or rendering defaults. Local implementation is not yet remotely integrated and has not received CI validation.
