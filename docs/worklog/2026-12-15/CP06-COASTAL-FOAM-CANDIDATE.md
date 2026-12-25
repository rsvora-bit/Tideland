# CP06 — Development Island coastal foam candidate

## Change

Commit `28b2e09fa77d875cbaa232d5a712e97456ce90ef` adjusts only the reversible candidate branch in the existing ocean shader. When the Development Island foam preview is active, it widens the material-mask shoreline band, increases the secondary mask contribution, and raises candidate foam blend strength. The Original water shader path and normal-world candidate guard are unchanged. No water physics, world generation, saves, or graphics defaults changed.

The paired captures showed the prior candidate masks were loaded and used but too faint to read at the standard coast view. After the adjustment, the coast capture shows a clear but bounded foam edge; the storm capture retains visible, coherent foam over waves. This is a local visual assessment, not Roman's approval.

Follow-up commit `d69cff159aaacec69034c53482bb1ab689dfef5f` gates the four candidate foam map lookups on the already computed `materialFoamBand` being nonzero. Outside the visible foam band, the mask and tint samples do not affect output because the foam contribution is exactly zero; the Original shader path is unchanged. The change remains candidate-only.

## Validation

- `npm run build`: PASS (TypeScript plus production Vite build; existing bundle-size advisory only).
- `VITE_TIDELAND_QA=1 npm run build`: PASS on the exact candidate commit.
- `node scripts/qa-server.mjs --mode=vite --port=5173 --log=/tmp/tideland-cp06-rendering-metal-v2.log -- node scripts/qa/rendering/development-island-qa.mjs --scope=rendering` with headed Chrome 159 and ANGLE Metal: PASS.
- The QA artifact manifest records exact build SHA `28b2e09fa77d875cbaa232d5a712e97456ce90ef`, Apple M5 Metal, 23 captures, and zero browser console/page errors.
- R5 assertions passed for matched coast and storm captures, exact source foam maps, actual uploads, cache release after Original, preserved water level/quality, and safe restoration. Ordinary-world tests refused the candidate. Save and settings storage remained byte-for-byte unchanged through Testing Mode, reset and safe exit.
- Optional matched performance capture passed on QA build `083944572dbf6c7c428fea976836f720118584fb`, Chrome 159 / Apple M5 ANGLE Metal, seed 731942, High preset, fixed calm coast camera, three alternating 8 s windows per profile, GPU timer every 16 rendered frames. All six windows had ≥30 completed samples with zero dropped/disjoint queries. Median window GPU p50: Original 16.915 ms, Candidate 17.253 ms (+2.0%); median window GPU p95: Original 19.426 ms, Candidate 21.123 ms (+8.7%). RAF remained approximately 16.67 ms and refresh-capped; draw calls (129) and triangles (165,651) were equal. This is a narrow static-scene shader-cost probe, not a representative whole-game FPS benchmark and not a performance improvement claim.
- After the lookup gate, exact-SHA rendering QA passed on `d69cff159aaacec69034c53482bb1ab689dfef5f`, Chrome 159 / Apple M5 ANGLE Metal, 23 captures, all R1–R5 Original/candidate checks, save/settings isolation, reset/exit and zero browser/page errors. Six alternating 8 s coast windows all had 30 valid GPU queries, no drops/disjoint. Median GPU p50: Original 15.303 ms, Candidate 15.742 ms (+2.9%); median p95: Original 17.121 ms, Candidate 17.882 ms (+4.4%). RAF remained refresh-capped; draw calls (129) and triangles (165,651) were equal. This run does not establish a performance win from the lookup gate; the candidate still has a small shader cost compared with Original.
- Pointer Lock acquisition/reacquisition was skipped by the host after `WrongDocumentError`; that manual gate remains open and is not reported as a pass.

## Evidence

- Baseline before the tweak: `outputs/day-sprint/2026-12-15/cp06-water-r5-metal/`.
- Exact candidate captures and JSON: `outputs/day-sprint/2026-12-15/cp06-water-r5-metal-v2/`.
- Calm A/B: `r4-r5-coast-original.png` and `r5-coast-candidate.png`.
- Storm A/B: `r4-r5-storm-original.png` and `r4-r5-storm-candidate.png`.
- Contact sheet: `contact-sheet.png`; manifest: `capture-manifest.json`; measurements: `material-performance.json`.
- These evidence folders are ignored local outputs and are not part of source history.
- Optional performance JSON: `outputs/day-sprint/2026-12-15/cp06-foam-perf-m5-final/r5-coastal-foam-performance.json`; exact build screenshots and capture manifest are alongside it.
- Lookup-gate exact-SHA evidence: `outputs/day-sprint/2026-12-15/cp06-foam-guard-d69cff1/`, including `capture-manifest.json`, `r5-coastal-foam-performance.json` and the contact sheet.

## Remaining gates

- Roman visual review is still required before considering any production adoption.
- The measured static-scene candidate GPU cost was slightly higher in this limited probe. No whole-game performance conclusion is claimed; the candidate shader remains opt-in.
- The lookup guard preserves the foam output but did not make the overall candidate faster than Original in the measured coast fixture. Retain the candidate only as reversible visual work pending owner review; do not claim a GPU optimization without a matched before/after measurement of the guard itself.
- Recheck device/profile behavior on Windows RTX 5060 if the owner requests hardware comparison.
