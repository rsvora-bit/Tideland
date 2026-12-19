# 01 — CP28 legacy rock parity

Status: PASS
Started: 2026-12-11 21:50 CET
Completed: 2026-12-11 22:04 CET

Starting SHA: `8aaa698d82dfb45b87f73e262a32d9150c8a8293`
Result SHA: `d7dd9b1dafedcc7e880c729ca96175ebd05006df`

## Scope and gate

Compare the immutable v0.16.0 build with the current candidate at identical seeds. Preserve exact node IDs/positions, rock and cliff transforms, all three classes of collision bounds, and generated model counts. Use visible Chrome with actual Apple hardware rendering; explicitly reject SwiftShader for this report. Capture matched Development Island geometry A/B screenshots separately.

## Commands and results

The optional headed mode in `scripts/qa/geometry/cp28-legacy-rock-parity-qa.mjs` uses Chrome + ANGLE Metal and asserts Apple/Metal renderer (SwiftShader rejected). Existing CI default remains headless SwiftShader.

On the exact v0.16.0 tag (`6a8b66efd501abdfd157e0f6843e33960fa7e595`) and candidate `d7dd9b1`, parity passed for seeds `731942`, `314159`, `271828`. Renderer: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5, Unspecified Version)`, Chrome 158, 1280×800. All eight categories deep-equal on every seed: resource IDs/positions, rock/cliff transforms, rock/cliff/resource collision bounds, rock/cliff authored model counts. No candidate geometry appears in ordinary worlds.

Counts:

| Seed | Nodes | Outcrops / cliffs | Rock / cliff / resource bounds | Rock / cliff model instances |
| --- | ---: | ---: | ---: | ---: |
| 731942 | 2033 | 192 / 20 | 134 / 20 / 198 | 192 / 20 |
| 314159 | 2033 | 187 / 18 | 121 / 18 / 198 | 187 / 18 |
| 271828 | 2033 | 181 / 18 | 118 / 18 / 198 | 181 / 18 |

Targeted checks on `d7dd9b1`:

- `npm run build` — PASS (TypeScript + production Vite build; existing >500 kB chunk advisory only).
- `npm run test:assets:world` — PASS: 31 GLBs, 31 collision proxies, LODs, all files under 512 KiB. Large boulder LOD0/1/2 is 960/152/80 triangles; other rock families have bounded economical LODs.
- `npm run test:development-geometry` with headed Chrome/Metal and expected SHA — PASS: 309 placements; 27 rock, 3 cliff, 37 resource colliders unchanged; all A/B conditions matched. Runtime assertion verifies exact material UUID and albedo/normal/roughness texture UUIDs on the same live mesh on both sides.
- `npm run test:rock-collision` headed Chrome/Metal — PASS: 20 cliff slabs with 20 live bounds; cliff contact no penetration; ordinary-world collider behavior retained; 20/20 player approaches blocked across five authored rock variants.
- Multi-view A/B screenshots — PASS at three fixed camera angles, clear weather, 10:00, Ultra, rock_01 2048px, 1920×1080; Apple M5 Metal; no console errors.

At Ultra the Development Island scene reported 17,072 original vs. 37,348 candidate rock triangles (all placements); full scene 739,517 vs. 773,147 triangles and 400 vs. 349 draw calls. On this display RAF median was refresh-capped at ~16.67 ms; these are not GPU timing or representative whole-game performance claims. Terrain contact diagnostics: 39 samples, max adjustment 0.783 m, mean 0.092 m.

## Changed files and evidence

Harness/source changes: `scripts/qa/geometry/cp28-legacy-rock-parity-qa.mjs`, `scripts/qa/geometry/rock-collision-qa.mjs`, `scripts/qa/geometry/development-geometry-qa.mjs`, and diagnostic-only `src/rendering/environment.ts`. Commits: `1df8e11872de54cbc67c3f0ff8a93dc76ca5267f`, `7008176808225f97707a4879614172a5a78fe346`, `d7dd9b1dafedcc7e880c729ca96175ebd05006df`.

Evidence outside Git: `outputs/overnight/2026-12-11/01-rock-parity/parity-d7dd9b1/summary.json`; `geometry-ab-final/{geometry-qa-results.json,geometry-comparison.json,geometry-ab-contact-sheet.png,geometry-large-boulder-original.png,geometry-large-boulder-candidate-lod0.png}`; `geometry-ab-multiview/{manifest.json,contact-sheet.png,front-original.png,front-candidate.png,reverse-original.png,reverse-candidate.png,low-flank-original.png,low-flank-candidate.png}`. The multiview manifest records identical exact material object and map identities per pair.

## Limitations and next step

The geometry A/B appearance is visibly different, but the live material assignment and all three map object IDs are identical for Original/Candidate; this evidence demonstrates geometry only. Screenshots are a technical comparison, not owner approval. Next: use the CP28 result as the parity baseline and continue with CP29 only after confirming provenance of approved source maps.
