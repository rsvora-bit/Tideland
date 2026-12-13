# v0.17.0 release review — 2026-12-13

**Status: integrated review baseline, not a validated release candidate.** Freeze new optimization scope for this review. Roman requests closure of the version; do not silently substitute an incomplete production world overhaul for the intended release. Public v0.16.0 and main remain untouched.

## Integrated source ancestry

- Canonical dev/v0.17.0-world-overhaul: c8b36acfe0870e704dac19d9b61eb434fa16090b.
- Stabilization/fir integration: 557728a7478eb1b533f4d48c721e708313fbbaae.
- Developer tools: d4a26342348ea3aa02805cc04234d9aa441a6c81.
- Terrain tiling and QA: 8878e31314377039bfa787fa738d52d91f2aa988; opt-in only.
- Grass restoration: b16391b570eecd469792e26c997ab3c4788fa555; local evidence 26d4d199d342fb52ce8542b32e3f7cd51404b05b.
- Material QA shard fix: c13a478462bb2d31167a3532e3dff73bba381051, a descendant of the canonical dev and all preceding source work. This review branch adds only documentation, including the later terrain benchmark decision. No cherry-pick or conflicting source merge is needed.
- Spatial batching / distance-based LOD: not implemented in the review baseline; defer experiments until release scope is settled. Do not merge parallel experimental work automatically.

## Evidence at review creation

- CI 49116452395 on c13a4784: changes and validate passed; browser save/world/interface, island world/rendering and six material shards running. Archive skipped by push routing. This is not a green release gate.
- Grass local 707/707 unit tests, TypeScript/build and RTX 5060 browser save/reload/overlap/demolition passed; historical player saves not exercised.
- Terrain M5 702/702 tests, build and opt-in island QA passed; RTX 5060 48 paired runs demonstrate culling with extra draw calls but lack actual presented FPS and GPU frametime. Retain original defaults.
- Previous material CI 49102510111 and 49107832271 cancelled mid-matrix. Docs-only CI 49109451533 succeeded with gameplay jobs skipped. Do not treat either as full approval.
- The owner asset register explicitly restricts candidates to evaluation; selection is not production approval. All nonapproved normal-world defaults remain original.

## Release blockers / closure sequence

1. Complete all mandatory browser shards on the integrated source; review actual manifests and failures. Reuse unchanged-code evidence only with documented diff and policy permission.
2. Owner full-world visual review of selected production assets/render profiles and explicit scope decision: complete World Overhaul rollout, or consciously narrow the release to the development/review tooling and verified fixes with original-world fallbacks. No unapproved asset promotion.
3. Independent Gemini audit of this exact source (read-only), triage reproducible findings, fix release-blocking defects, rerun affected tests.
4. Full historical archive gate via workflow_dispatch on the eventual dev candidate, copied historical saves and compatibility evidence; dependency audit review, matched full-world baseline and owner acceptance of limitations. Current hardware comparison evaluates terrain tiling, not full v0.16→v0.17 performance.
5. Freeze actual release SHA and reconcile version metadata, website/changelog/roadmap and approved screenshots; perform required candidate validation and release checklist. Until then no main merge, new tag, release, or Pages deployment.

If any mandatory gate is incomplete, report it as such. Avoid unnecessary optimization or benchmark expansion before closure.
