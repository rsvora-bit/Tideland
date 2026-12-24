# Loot containers, stations and cooking

Rules live in [`src/survival/containers.ts`](../src/survival/containers.ts), [`src/survival/cooking.ts`](../src/survival/cooking.ts) and [`src/crafting/recipes.ts`](../src/crafting/recipes.ts). This table is a copy for reading; the code decides.

## Containers

They exist in worlds of revision 9 and newer. Older saves keep their island as it was. The Development Island shows one of each kind in the station yard.

Barrels and heaps have hit points, shown while you aim at them, for example **42 / 50 HP**. One blow takes: bare hand 4, rock or hammer 8, spear 9, hatchet or pickaxe 14, cleaver 14, quarry maul 25. The numbers are in `src/survival/containers.ts` (`hp`, `blowDamage`). Damage is saved, and a renewed container is whole again.

| Container | How it opens | Contents (chance · amount) | At least | Comes back after |
|---|---|---|---|---|
| Blue barrel | 50 HP · 7 blows with the rock | scrap 100 % · 2–5, metal 30 % · 6–14, wiring 20 % · 1, gears 14 % · 1 | 1 thing | 25 min |
| Yellow barrel | 35 HP · 40 HP · 5 blows with the rock | scrap 100 % · 4–8, wiring 34 % · 1–2, gears 32 % · 1, sulfur ore 22 % · 8–20, machine parts 16 % · 1, tech parts 3 % · 1 | 2 things | 30 min |
| Junk heap | 5 blows with the rock | scrap 100 % · 6–14, metal 70 % · 15–36, wood 40 % · 20–50, gears 28 % · 1–2, machine parts 14 % · 1 | 2 things | 40 min |
| Food crate | E | canned food 90 % · 1–3, bottled water 75 % · 1–2, berries 30 % · 3–8, bandage 18 % · 1 | 2 things | 45 min |
| Supply bag | E | canned food 65 % · 1, bottled water 60 % · 1, berries 40 % · 2–6, bandage 12 % · 1 | 1 thing | 35 min |

- A blow with the rock, hammer or spear counts 1; hatchet, pickaxe and cleaver 1.5; the quarry maul 3; anything else, also an empty hand, 0.5. Blows are not saved.
- Minutes are played time. A container returns only when the player is more than 45 m away, does not look towards it within 200 m, and nothing the player built is within 22 m (42 m around a homestead beacon). A container under a player's building is hidden.
- Barrels and heaps drop their contents on the ground. Crates and bags fill the pack; what does not fit falls beside them. With too many things on the ground the container stays closed.
- **Places.** Every landmark and abandoned place has its own set (for example the shipwreck: two blue barrels, a yellow one and a food crate; the collapsed warehouse: two food crates, a junk heap and a yellow barrel). Groups of one to three barrels stand beside roads every 54–94 m; every fourth group is a junk heap with a barrel.
- **Identity.** Places, names and contents follow from the world seed, the container's name and how many times it has come back. A save holds only the containers that were emptied at least once (`progression.containers`), so loading can neither repeat nor reroll loot.
- **Red fuel barrels** are left for later on purpose: the generator, stove and furnace burn wood, so liquid fuel would have no use.

## Workbenches

| Station | Made at | Research | Material | Time |
|---|---|---|---|---|
| Workbench I | by hand | none | 250 wood, 40 metal | 6 s |
| Workbench II | Workbench I | Workbench II Research, 80 scrap | 350 wood, 150 metal | 8 s |
| Workbench III | Workbench II | Workbench III Research, 150 scrap | 500 wood, 350 metal | 10 s |
| Field kitchen | Workbench I | Field Kitchen, 40 scrap | 140 wood, 80 stone, 45 metal, 15 scrap | 6 s |
| Reinforced chest, 36 slots | Workbench II | Advanced Fabrication, 90 scrap | 300 wood, 90 metal, 1 gear | 5 s |

A bench serves recipes of its level and below within 5 m. The recipe `reinforced_storage` used to make a second plain storage box; it now makes the reinforced chest and keeps its name, so crafting queues in old saves go on.

## Field kitchen

One slot for wood, four for ingredients, three for meals. With the stove on it cooks one meal after another and always starts the richest one it has everything for. The queue, the meal in progress and the outputs are saved.

| Meal | Ingredients | Wood | Time | Makes | One portion |
|---|---|---|---|---|---|
| Island goulash | 1 canned food, 2 raw meat, 1 water | 4 | 36 s | 2 | 65 food, 16 water, 12 health |
| Hunter stew | 2 raw meat, 4 berries, 1 water | 3 | 28 s | 2 | 48 food, 18 water, 6 health |
| Berry soup | 6 berries, 1 water | 2 | 18 s | 2 | 26 food, 24 water |
| Cooked meat | 1 raw meat | 1 | 8 s | 1 | 24 food |

Water is a bottle of water or a filled water pouch; the empty pouch comes back. Eaten cold, canned food gives 30 food and 6 water; bottled water gives 35 water. A campfire still cooks single pieces of meat in 12 s.
