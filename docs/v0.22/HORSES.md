# Horses — state and hand-over

**State: done and in the game.** Tried first on the Development Island (an isolated scene without saving), then in the normal world. D3D11, RTX 5060: `scripts/qa/world/horse-v22-qa.mjs` with `island` 10 of 10 and `world` 11 of 11. `ride-save-v22-qa.mjs`: a ridden horse survives a real save and a new start, 4 of 4.

## In the game

- Up to three herds of three on open grass, away from the landing, the roads, the places and what the player has built. Islands of revision 7 and newer have them too; nothing is written over an old save until the player tames one.
- A wild horse runs from a runner, from a walker without food and from shots. With 5 berries or 3 herbs in the hand it lets a slow player come. Three meals and it is tame. Trust of a wild horse is not saved.
- A saddle is made at workbench 2 or bought in the Outpost for 90 scrap. Hold it and press E; a hammer takes it off.
- W trot, Shift gallop, A/D turn, S stop and back up, Space jump, H neigh, E get off. On foot H calls the nearest own horse within 110 m.
- Strength lasts for 38 seconds of gallop and comes back in a minute of rest, slower when the horse is hungry. Food lasts an hour of play.
- Roads are faster, snow and sand slower, hills slower. The horse refuses water deeper than 1.05 m, drops deeper than 1.7 m and slopes above about 35°.
- At most four own horses; the map marks them with a horseshoe. Turrets, traps and predators leave horses alone, and horses cannot be hurt.

## Modules

`src/world/horse.ts` rules without graphics (movement, gaits, hunger, behaviour, herds, check of the save) · `src/app/HorseService.ts` taming, riding, solids, sounds, panel · `src/rendering/craft/horseView.ts` model, gaits, saddle · `tools/world-art/build_fauna_v22.py` (`horse`) and `build_garden_v22.py` (`it_saddle`) our own procedural models. The save keeps `progression.horses`, optional and checked.

## Physics

The horse moves with rays for its hooves and a box for its body, as the bicycle does. No dynamic Rapier body takes part, so nothing can throw it. A standing horse has a solid that the player cannot walk through; while it is ridden the solid is taken away and the box is as tall as the rider.

## Tests

`tests/unit/world/horse.test.ts`: gaits, bends, hills, water, precipice, walls at each speed, jump over a fence, strength, hunger, behaviour, ten minutes near the meadow, herds on ten islands, save.

## Open

- Low branches without a solid touch the view.
- Bridle, reins and hands: `src/rendering/craft/horseTack.ts`. The hands are those of the bicycle rider (`tools/world-art/build_bike_v15.py`), taken apart and moved; bridle and reins are made in code. No new asset. They are seen on every saddled horse and from the saddle only.
- Riding into the metro makes the player get off on the stairs.
