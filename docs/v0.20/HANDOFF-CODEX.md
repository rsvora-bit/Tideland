# Hand-over for Codex: models, icons and catalogue

**On 2026-12-25 Roman gave the models and icons to Claude Code. Do not start a batch before Roman assigns it to you; check the reports for what is finished.** Then you can work without further questions. Read [AGENTS.md](../../AGENTS.md), then the [style guide](STYLE-GUIDE.md), the [pipeline](BLENDER-PIPELINE.md) and the briefs in [manifest.generated.json](data/manifest.generated.json).

- **Branch:** `dev/v0.20.0-world-survival-overhaul`. Work in your own worktree. Before each push: `git fetch`; when the branch moved, an ordinary merge, never a force push or rewritten history.
- **Your files:** `tools/world-art/*_v7*`, `assets-qa/env-art/models-v7/`, `public/assets/world-art/models-v7/`, new files in `public/assets/world-art/icons-v4/`, `docs/v0.20/data/`.
- **Not your files:** everything in `src/`, `package.json`, workflows, `main`, tags. When you need a change there, write it into your report.
- **Nothing is downloaded.** Everything is made by script or by hand in Blender.

## X01 — Check first

Write `tools/world-art/check_v7.mjs` as described in the pipeline, and a contact sheet that shows each item from the front, side and top, its three levels, its icon at 48, 64 and 128 px and its neighbours. Try it on the finished `models-v6` packs: report what it says about them, do not change them.

**Done when** the script fails on a deliberately wrong file for each rule.

## X02 — First batch (one night)

Twelve small items, in this order:

`charcoal` `sulfur` `gunpowder` `hqMetal` `cloth` `rope` `leather` `animalFat` `metalPipe` `sheetMetal` `herbs` `mushroom`

For each: ground model with three levels, icon, provenance. `mushroom` also needs a hand model. **Then stop and show it.** The next batches follow the look Roman approves here.

## X03 — Tools, clothing, stations

1. `steelHatchet` `steelPickaxe` `huntingKnife` `oilLantern`: hand models hold the same grip as the present hatchet, pickaxe and cleaver, so that the existing motions fit. Check with `tools/world-art/check_grips.py`.
2. `repairBench` `dryingRack` `campStove` `fieldBed` `rainCollector` `largeFurnace` `windGenerator` `solarPanel` `batteryBank`: placed model, small ground model, icon. Moving parts are their own nodes.
3. The rest of the items marked `new` in the manifest.

## X04 — Containers, vehicles, places

From `world` in the manifest. Each closed container also has an open or broken state (`__open`, `__broken`). Vehicles are invented; no known make may be recognised.

## X05 — Building pieces

Wait for the socket sizes from Claude (W01). Base size today: 3 m wide, wall 2.8 m, thickness 0.16 m, foundation 0.48 m, door 1.05 × 2.15 m (`src/config/balance.ts`). Three grades each, joins like `building_<grade>.glb`.

## X06 — Rework

The manifest entries with `kind: "rework"`. The ItemId and the old source stay; the new model gets a new file. Clothing first: five folded stacks look alike today.

## For each item

- [ ] `check_v7.mjs` passes
- [ ] contact sheet looked at, not only made
- [ ] looks like what the name says, without reading the name
- [ ] differs from its neighbours in grey scale at 48 px
- [ ] provenance written
- [ ] `approval` in your report: `modelled` or `ready for review`; only Roman sets `approved`

## Report

`docs/v0.20/reports/<date>-codex.md`: commit, finished ItemIds, contact sheets, triangles and bytes measured, what failed, what you need from Claude. Numbers only from output you really have.
