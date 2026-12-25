# CP03-B Windows / RTX 5060 validation

Date: 2026-12-21 (Europe/Prague)

## Candidate and environment

- Candidate source: CP03-B commit `76b3c3b370da4da0f81db64f00f42c240801f5fa`, followed by the owner-approval documentation commit `06d94c62d99baccbe46975e391d7d0a5e67b9f8a`; locally cherry-picked onto dev parent `9b9cb54716907dbf3ec510bc074452c605b04d90`.
- Integrated local HEAD before this evidence note: `ffe3d7054e57bfacfa1e4b0a300d2197fc155b7c`.
- Browser: headed Chrome 159, isolated temporary browser profiles, QA build, `--angle=d3d11`.
- WebGL renderer recorded by each test: `ANGLE (NVIDIA, NVIDIA GeForce RTX 5060 (0x00002D05) Direct3D11 vs_5_0 ps_5_0, D3D11)`; vendor `Google Inc. (NVIDIA)`.
- QA entry point: `node scripts/qa-server.mjs --mode=static --port=4187 -- node tools/viewmodel-prototype/cp03-weapon-qa.mjs --tool=<tool> --url=http://127.0.0.1:4187/ --angle=d3d11 --out=test-results/cp03-weapons-rtx5060/<tool>`.

## Results

| Tool | Assertions | Console errors | Screenshots | Result JSON |
| --- | ---: | ---: | ---: | --- |
| Hunting bow | 12/12 | 0 | 24 | `test-results/cp03-weapons-rtx5060/bow/bow-qa.json` |
| Field spear | 11/11 | 0 | 21 | `test-results/cp03-weapons-rtx5060/spear/spear-qa.json` |
| Salvage revolver | 12/12 | 0 | 24 | `test-results/cp03-weapons-rtx5060/revolver/salvageRevolver-qa.json` |

All three tests verified attachment and rendering, authored action animation, switching and walking/sprinting, triangle budgets, and stable GPU counters over attach/detach cycles. Bow QA covered full and partial draw/release. Spear QA covered thrust and a wildlife strike. Revolver QA covered shot/muzzle flash/recoil, cylinder advancement and reload. Each QA run reported no application console errors. The evidence files and screenshots are local ignored QA outputs and are intentionally not committed.

## Build and test validation

- `npm test -- tests/unit/player`: passed, 15 files and 105 tests.
- `VITE_TIDELAND_QA=0 npm run build`: passed. A scan of production output found no viewmodel prototype GLB assets and no `window.__TIDELAND` QA bridge. Weapon gameplay item identifiers may remain in production; these are not prototype assets or QA APIs.
- `VITE_TIDELAND_QA=1 npm run build`: passed; the explicit QA build contains the prototype and QA instrumentation.
- The production build reported Vite's existing advisory about a chunk over 500 kB. No gameplay or production asset rollout was made.

## Scope and limitations

The weapons remain QA/DEV-only. This validates functional and visual browser behavior on the RTX 5060 and records the browser renderer. It is not a performance benchmark, does not validate all gameplay/world scenarios, and does not change gameplay balance or save data. No claim is made here that CP03 has passed Full Release QA. The prototype was not enabled in the ordinary production build.
