# Crafting tree and stations

## What v0.19 already has

`src/crafting/TechTreeUI.ts`, `techTree.ts`, `techTreeLayout.ts`: 11 research nodes in three levels, icons, links that show real dependencies, locked and unlocked state, price, search, zoom, pan, jump to a level, detail with recipes, a tab for making, missing materials, both languages. The reference page <https://rusthelp.com/tools/techtree> was used for how a tree is used, not for its look or content.

## What is missing

| ID | Prio | Change | Done when |
| --- | --- | --- | --- |
| T1 | P1 | Three separate questions, three places: **research** (tree), **make** (list), **station** (its own screen) | a new player finds the hatchet recipe and the first research without help |
| T2 | P1 | Filter "can make now"; counts in brackets | same result as the rules for 200 random inventories |
| T3 | P1 | Pin one goal: its missing materials stay on the screen | survives save and load; disappears when made |
| T4 | P1 | Open from the inventory: right click or a button on an item → recipe and what it is used for | works for each item that has a recipe |
| T5 | P1 | Full chain of a recipe: 4 ropes → 100 fibre, with where each raw material comes from | numbers equal the sum by hand for the 40 new items |
| T6 | P1 | Station switch at the top: hand, bench I to III, kitchen, furnace, drying rack, repair bench; far ones are shown but grey with the distance | nearest station chosen by itself |
| T7 | P2 | Path to a locked node: highlighted, total price of all steps | equals the sum of its unopened prerequisites |
| T8 | P2 | Keyboard and focus order for the whole tree | usable without a mouse |

## New research

Each new node leaves the old ones as they are. A save that has a bench III does not get new nodes for free. IDs are in `data/planned-research.json`.

| Node | Level, price | Needs | Opens |
| --- | --- | --- | --- |
| Field Workshop · Polní dílna | I, 60 scrap | Field Engineering | hunting knife, oil lantern, camp stove, repair bench |
| Material Refining · Zpracování surovin | II, 100 scrap | Workbench II Research | gunpowder, metal pipe, sheet metal, large processor |
| Renewable Power · Obnovitelná energie | III, 150 scrap | Advanced Fabrication, Workbench III Research | wind generator, solar panel, battery bank |

Existing nodes gain: Efficiency Tooling the steel hatchet and pickaxe (made at bench II), Advanced Fabrication binoculars, wall lamp and chest lock, Field Medicine the air filter. Prices are proposals for the balance table (E6).

## Chains

```
wood → charcoal ─┐
sulfur ore → sulfur ─┴→ gunpowder → cartridges, shells
HQ ore + charcoal → high quality metal → steel hatchet, steel pickaxe, large processor, battery bank
hide + animal fat → leather → cap, knife, steel tools
animal fat + cloth → fuel → generator, diving tank
fibre → cloth → field bed, salve, filter, wind generator
fibre → rope → drying rack → leather, dried meat
metal → pipe, sheet metal → camp stove, repair bench, large processor
herbs → tea, salve        mushrooms → soup
```

`scripts/docs/item-catalog.mjs --check` proves that every item can be reached from nature, animals and loot, and that research has no circle. It does not prove balance: that is E6.

## Rules that must hold

1. Old recipes and their IDs stay. Cartridges and shells get a second recipe, so crafting queues in old saves go on.
2. No way round makes more than it costs, including the recycler. A test walks all recipes.
3. The first half hour stays within 15 % of the times of v0.19.
4. A station does something a lower one cannot; the kitchen, furnace, rack and repair bench are not benches with another picture.
5. **Repair:** costs a part of the recipe by missing durability, never brings back more than 100 %, and each repair lowers the highest durability a little. Exact numbers come from E6.
