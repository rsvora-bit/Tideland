# Lightning and forest fires

A bolt can set a tree on fire (`src/survival/wildfire.ts`). In a drought the fire jumps to trees within 10 m, at most three jumps and six trees for one bolt, eight at once on the island. Rain and wet ground hold it down and put it out; snow keeps trees from catching at all.

- **Buildings are safe.** Nothing burns within 14 m of what the player built, and a fire harms no building. Damage to bases needs Roman's approval and is not in the game.
- **The economy is unchanged:** a charred tree still gives its wood. The black ground is green again after 25 minutes of play.
- **It hurts the player:** 3 health a second within 2 m of a trunk in flames, in steps of half a second, before armour; ash does not. Several trees hurt no more than one. Numbers in `FIRE_HURT`, approved by Roman on 2026-12-31.
- **Cost:** flames and smoke are two instanced draws (`src/rendering/WildfireView.ts`); far from the player the fire is reckoned every two seconds instead of four times a second.
- **Save:** optional `progression.wildfire` on the clock of the world, so a pause stops it.

Limits: the shadow of burnt leaves stays, and trees drawn as distant pictures are not charred.

Checks: `tests/unit/world/wildfire.test.ts`, `scripts/qa/world/wildfire-v22-qa.mjs`, `scripts/qa/world/deep-loot-v22-qa.mjs` (wounds).
