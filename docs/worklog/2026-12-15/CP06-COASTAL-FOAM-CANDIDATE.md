# CP06 — Development Island coastal foam candidate

## Change

Commit `28b2e09fa77d875cbaa232d5a712e97456ce90ef` adjusts only the reversible candidate branch in the existing ocean shader. When the Development Island foam preview is active, it widens the material-mask shoreline band, increases the secondary mask contribution, and raises candidate foam blend strength. The Original water shader path and normal-world candidate guard are unchanged. No water physics, world generation, saves, or graphics defaults changed.

The paired captures showed the prior candidate masks were loaded and used but too faint to read at the standard coast view. After the adjustment, the coast capture shows a clear but bounded foam edge; the storm capture retains visible, coherent foam over waves. This is a local visual assessment, not Roman's approval.

## Validation

- `npm run build`: PASS (TypeScript plus production Vite build; existing bundle-size advisory only).
- `VITE_TIDELAND_QA=1 npm run build`: PASS on the exact candidate commit.
- `node scripts/qa-server.mjs --mode=vite --port=5173 --log=/tmp/tideland-cp06-rendering-metal-v2.log -- node scripts/development-island-qa.mjs --scope=rendering` with headed Chrome 159 and ANGLE Metal: PASS.
- The QA artifact manifest records exact build SHA `28b2e09fa77d875cbaa232d5a712e97456ce90ef`, Apple M5 Metal, 23 captures, and zero browser console/page errors.
- R5 assertions passed for matched coast and storm captures, exact source foam maps, actual uploads, cache release after Original, preserved water level/quality, and safe restoration. Ordinary-world tests refused the candidate. Save and settings storage remained byte-for-byte unchanged through Testing Mode, reset and safe exit.
- Pointer Lock acquisition/reacquisition was skipped by the host after `WrongDocumentError`; that manual gate remains open and is not reported as a pass.

## Evidence

- Baseline before the tweak: `outputs/day-sprint/2026-12-15/cp06-water-r5-metal/`.
- Exact candidate captures and JSON: `outputs/day-sprint/2026-12-15/cp06-water-r5-metal-v2/`.
- Calm A/B: `r4-r5-coast-original.png` and `r5-coast-candidate.png`.
- Storm A/B: `r4-r5-storm-original.png` and `r4-r5-storm-candidate.png`.
- Contact sheet: `contact-sheet.png`; manifest: `capture-manifest.json`; measurements: `material-performance.json`.
- These evidence folders are ignored local outputs and are not part of source history.

## Remaining gates

- Roman visual review is still required before considering any production adoption.
- No matched GPU timing or performance improvement is claimed; the candidate shader uses additional mask/color samples and remains opt-in.
- Recheck device/profile behavior on Windows RTX 5060 if the owner requests hardware comparison.
