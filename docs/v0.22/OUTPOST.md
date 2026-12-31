# Outpost — state and hand-over

**State: done and in the game, in new worlds (revision 15).** Checked on D3D11 (RTX 5060) with `scripts/qa/world/outpost-v22-qa.mjs`, 19 of 19.

A walled trading post beside the road, 52 × 42 m: a gate with a barrier and a wave as its sign, two guard towers, a blue market hall with three traders, six vending machines, a brick workshop, a recycler under a lean-to, a water tower, a fire, tables under parasols and carts with vegetables. The model is our own and procedural; no foreign models, textures or names were used.

## Rules

- **Peace.** No animal or robber comes in or follows the player inside. A drawn bow, a shot or a throw is refused. The first try brings a warning that is remembered for ten minutes; the second makes the player hostile for five. Then trade is closed and the guards of the towers fire when they can see the player (12 damage, less accurate with distance). Death ends the hostility.
- **Trade.** Scrap is the only money. The stock comes back every 40 minutes of play, also when the game was saved in between. The post pays the full price for the first half of what it takes and half for the rest. No rifles, no red card, nothing from the vaults.
- **No endless profit.** A test takes every offer, recipe and recycling and requires that what can be bought for scrap brings back less, with a margin of 30 % for the scrap tea.
- **Public machines.** Recycler, workbench 1, repair bench and fire. They cannot be carried away and do not count among the stations of the player.
- **No building** within 40 m of the walls.

## Old worlds

Islands of revision 14 and older load unchanged and get no Outpost, because their owners may have built anywhere. Checked with `scripts/qa/world/older-world-v22-qa.mjs`. To trade, start a new world.

## Modules

| File | Content |
| --- | --- |
| `src/world/outpostPlan.ts` | where the post stands, its measures, what lies inside |
| `src/world/landmarkSites.ts`, `landmarkSites.json` (22) | placement, solids, anchors |
| `src/survival/outpostTrade.ts` | shops, prices, stock, peace, validation of the save |
| `src/app/OutpostService.ts` | people, prompts, guards, lamps |
| `src/ui/tradePanel.ts` | window of a shop |
| `tools/world-art/build_outpost_v22.py` | model; publish with `publish-v22.sh`, then put kind 22 of `sites.json` into `landmarkSites.json` |

The save keeps `progression.outpost` (next delivery, trades, warning, hostility); it is optional and checked.

## Numbers

Model 128 864 / 35 428 / 8 804 triangles in three levels, 13 materials, 202 solids, 3.5 MB. Whole views measured inside: 381–514 draw calls and 1.46–2.75 M triangles on High at 1280 × 720. The view past a tower to the forest (2.75 M) is above the scene limit of 2.6 M; most of it is forest.

## Tests

`tests/unit/world/trading-post.test.ts` (ten seeds: level, dry, reachable, distances, road to the gate, nothing through the walls), `tests/unit/gameplay/outpost-trade.test.ts` (offers, loop of profit, stock, peace, save, building).

The panes are armoured: a shot leaves a crack, but they never break, so trade stays protected. Walls have plaster, brick and slab; those three have no KTX2 and load as WebP.

## Open

- Traders use the model of the scavengers without weapons. Their clothes are dyed ochre, sea blue and wine red (`src/combat/fauna/traderCloth.ts`); faces of their own would still help.
- Frame times inside the post: [PERFORMANCE.md](PERFORMANCE.md).
