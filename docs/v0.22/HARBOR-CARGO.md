# Cargo ship and Harbor — state and hand-over

| Part | State |
| --- | --- |
| Trial of a moving deck | **done**, result below |
| Cargo ship | **done and in the game** in new worlds (revision 15) |
| Harbor, docking of the ship, cranes that work | **built, see [HARBOR.md](HARBOR.md)**; approved by Roman on 2026-12-30 |

## Trial of a moving deck

`tests/unit/world/moving-deck.test.ts` uses the real physics of the game. A deck that sails at 5 m/s in a bend carries a standing player for a minute with a slide under 5 cm. A bag that lies loose slides more than 5 m in 5 seconds, and guards keep their posts in world coordinates. The brief allows a standing variant in that case, so the ship **sails in and out for the eye and can be boarded only at anchor**.

## In the game

- First call after 50 minutes of play, then every 70 to 100 minutes. It does not come in a storm or fog.
- The ship sails 820 m along a straight lane, sounds its horn, anchors for 25 minutes, warns at 3 minutes, 1 minute and 15 seconds, and leaves. The map shows it all the time.
- Stairs lead out of the water on both sides. Decks, forecastle, two house decks and the bridge can be walked.
- Seven crates on the decks and a safe on the bridge. The safe needs three minutes after E, sounds an alarm and draws the guards. It cannot be started when too little time is left.
- Eight guards on their own parts of the decks. A fallen guard stays down for this call, also after loading.
- Whoever is aboard at departure is put into the water beside the hull. Things the player dropped or built there are moved to the nearest shore.
- While a player is in the way ahead, the ship waits up to 75 seconds; then he and his boats are set aside, never run over.
- No building on the ship.

**Approved by Roman as they are on 2026-12-31:** the goods of the ship are a new source in the economy. Tables: `CRATE` and `SAFE` in `src/survival/cargoShip.ts`. Existing yields were not changed. Against the proposal there are eight guards instead of nine, and the safe takes three minutes instead of ten.

## Modules

`src/world/shipLane.ts` berth and lane from the seed · `src/survival/cargoShip.ts` event, goods, check of the save · `src/app/ShipService.ts` model, solids, guards, horn, notices · `tools/world-art/build_ship_v22.py` model (own work, no external sources) · `src/world/landmarkSites.json` kind 23: solids and anchors.

The save has the optional `progression.cargoShip`. Older worlds never get it. The limit of world stations rose from 64 to 112: a new world with the Outpost already had 64, and any supplies on top made the save invalid.

## Checks

- `tests/unit/world/cargo-ship.test.ts`: berths on ten seeds, all stages, save in each stage, a walk with the real physics from the water to the bridge on both sides.
- `scripts/qa/world/ship-v22-qa.mjs`, normal world, seed 731942, RTX 5060, D3D11, headless Chrome: 17 of 17, with a real save and load on the bridge.
- Draw calls and triangles in the same run at 1280×720: from the side 331 and 1.14 M, on the bridge 310 and 0.93 M, on the bow 272 and 0.80 M. Frame time was not measured.

## Open

- Discs of light under the floodlights now show the decks at night (`src/rendering/lightPools.ts`); walls stay fairly dark.
- Seen in play only on seed 731942. How the horn, engine and alarm sound has not been judged by ear.
- The first load of the model while playing was not measured for a hitch.
- Boats are set aside by rule; that was not tried in the running game.

## First proposal of the Harbor (history)

Built since then, with changes: [HARBOR.md](HARBOR.md). It has no fuel pump and no workbench.

An own industrial place on the coast, only in new worlds.

- **Place:** `src/world/harborPlan.ts`, a level shore with at least 9 m of water within 60 m, a road within 150 m, 200 m from the Outpost and the start. The berth of the ship would then lie at its pier.
- **Shape:** quay 110 × 45 m, two piers, a warehouse, a customs house, a container yard with lanes, two gantry cranes, slipway for boats. Ways in by road, by the slipway and through a drain.
- **Puzzle:** a fuse in the customs house gives power to one crane; the crane sets one of three containers on the quay, and that one opens. The crane moves on a fixed path, without free physics.
- **Services:** public recycler, fuel pump, two to four guards.
- **Docking:** at most one per call. The ship lies at the pier with two gangways and warns 60 seconds before it leaves. The hull stands still while docked, so everything learnt from the anchored ship holds.
- **Budget:** 550 draw calls and 2.6 M triangles for the view of quay and ship together; containers as instances.
- **Order:** plan on ten seeds, plain solids to walk through, model, puzzle, docking, goods. Each step can be stopped.
