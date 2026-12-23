
# Source & Asset Inventory (`3481b0f8f6fcfe4eb53bad8657c7072266dbecf7`)

## Zdrojové soubory v `source/` (1 112 trackovaných nebinárních souborů)
Exportováno přímo z `git ls-files` na přesné revizi `3481b0f8f6fcfe4eb53bad8657c7072266dbecf7`:
- `src/` (268 TypeScript souborů):
  - `src/app/` — `GameApp.ts`, `FrameLoop.ts`, benchmarky, světová relace, testovací bridge
  - `src/rendering/` (88 souborů) — `environment.ts`, `materials.ts`, `WorldPostFX.ts`, `DepthAO.ts`, `textureFiltering.ts`, `envArt/*`, `viewmodel/*`, `nature/*`
  - `src/world/` (20 souborů) — `atmosphere.ts`, `coastalLighting.ts`, `horizon.ts`, `noise.ts`, `materials.ts`
  - `src/terrain/` (4 soubory) — `island.ts`, `relief.ts`, `roads.ts`, `raycast.ts`
  - `src/survival/`, `src/crafting/`, `src/building/`, `src/combat/`, `src/entities/`, `src/inventory/`, `src/items/`, `src/physics/`, `src/player/`, `src/audio/`, `src/save/`, `src/ui/`, `src/ui/v19/`
- `tests/` — unit testy (`166` souborů)
- `scripts/` & `tools/` — QA skripty, asset pipeline, KTX2 a Blender skripty
- `docs/` — roadmapy, architektonická dokumentace a worklogy
- Konfigurace: `package.json`, `tsconfig.json`, `vite.config.ts`, `AGENTS.md`, `CLAUDE.md`

## Binární aktiva (mimo `source/`, viz `BINARY-ASSETS-INVENTORY.csv`)
Celkem **1 792** binárních souborů (~698 MB v `public/` a `assets-qa/`):
- `.webp`: 1 203 souborů (309.39 MB)
- `.ktx2`: 262 souborů (90.85 MB)
- `.glb`: 140 souborů (99.26 MB)
- `.bin`: 16 souborů (153.52 MB)
- `.jpg`: 63 souborů (38.77 MB)
- `.png`: 9 souborů (5.39 MB)
- `.gltf`, `.svg`, `.json`, `.txt`, fonty, wasm

Vyloučeno z archivu: `.git/`, `node_modules/`, `dist/`, `test-results/`, osobní savy (`localStorage`), přístupové údaje.
