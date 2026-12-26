# v0.20 — World & Survival Overhaul: working folder

**In development, not released.** [Areas](AREAS.md) says what is done, begun and planned. The version, its stages and its criteria are in the [main plan](../V0.20.0-WORLD-SURVIVAL-OVERHAUL-PLAN.md). This folder holds what the agents need to work from.

| Document | What it answers |
| --- | --- |
| [Areas](AREAS.md) | for each area: today, changes, what stays, files, order, criteria, tests, state |
| [Backlog](BACKLOG.md) | what to do, in which order, who does it, in which files, when it is done |
| [Item catalogue](ITEM-CATALOGUE.md) | every item today and planned: source, recipe, use, models, tests, grade A to D (generated) |
| [Visual assets](VISUAL-ASSETS.md) | every model to make or rework (generated) |
| [Style guide](STYLE-GUIDE.md) | how items look, how icons are taken |
| [Crafting tree](CRAFTING-TREE.md) | research, recipes, stations and the screen for them |
| [Loot](LOOT.md) | containers, places, contents, renewal |
| [Blender pipeline](BLENDER-PIPELINE.md) | commands from the model to the game |
| [Provenance](PROVENANCE.md) | who made the models and icons, with which script, triangles |
| [Hand-over for Codex](HANDOFF-CODEX.md) | tasks that can start without further questions |
| [Hand-over for Antigravity](HANDOFF-ANTIGRAVITY.md) | prototypes and checks in the game |
| [Gallery](GALLERY.md) | new and reworked items, before and after |
| [Windows playtest](WINDOWS-PLAYTEST.md) | what Roman tries on the RTX 5060 (Czech) |
| [QA plan](QA-PLAN.md) | tests, saves, performance, visual approval |

## Data

| File | Edited by hand | Content |
| --- | --- | --- |
| `data/existing-items.json` | yes | grade and wanted change of the items in the game |
| `data/planned-items.json` | yes | the new items (C) |
| `data/later-items.json` | yes | put off, with the reason (D) |
| `data/planned-research.json` | yes | new research nodes |
| `data/world-assets.json` | yes | building pieces, containers, vehicles, places |
| `data/asset-defaults.json` | yes | shared rules for pivots, detail levels and checks |
| `data/inventory.generated.json` | no | facts read from the code |
| `data/manifest.generated.json` | no | one job per model, for tools and agents |

`node scripts/docs/item-catalog.mjs` writes the generated files. `--check` changes nothing and ends with an error when a file is out of date, an ID or name is used twice, an ingredient or research node is unknown, research goes in a circle, or an item cannot be reached from the start of the game.

## The list of 150 items

Roman supplied the Gemini table on 2026-12-25. It has 150 lines, 54 marked as existing and 96 as new, and no ID twice. `data/gemini-150.json` leads every line to an item of ours, and the [catalogue](ITEM-CATALOGUE.md#the-list-of-150-items-from-gemini) shows the result.

- Two lines marked as new are already in the game: the water bottle and the large chest. The kitchen, canned beans and coastal stew exist under our own names.
- It added seven items to v0.20: metal blade, canned fish, water jug, cloth headwrap, wooden ladder, wooden sign and fur rug.
- Seven items of the game are missing from the list; they stay.
- Where names differ, our ItemId stays (`refinedSulfur` is `sulfur`, `windTurbine` is `windGenerator`).
