# The Harbor

One harbour on every new island of world revision 15 that has a shore with deep water; the freighter docks there. Where no such shore exists (none of the ten test seeds) the ship anchors off the coast as before. Approved by Roman on 30 December 2026.

| Part | Where |
|---|---|
| Place: yard, pier, lane of the ship | `src/world/harborFrame.ts`, `src/world/harborPlan.ts` |
| Levelled yard with a drop before the quay | `levelSites` in `src/terrain/island.ts` (`quay`) |
| Road to the gate in the back wall | `yard` in `src/world/transport.ts` |
| Model and solids (kind 24), moving crane parts | `tools/world-art/build_harbor_v22.py` → `site_24.glb`, `crane_v22.glb` |
| Crane rules, saved as `progression.harbor` | `src/survival/harborCrane.ts` |
| Guards, fuse box, lever, crane picture | `src/app/HarborService.ts` |
| Docking | `docked` in `src/app/ShipService.ts` |
| Light on the floors at night (Harbor and ship) | `src/rendering/lightPools.ts` |

**What is there.** Warehouse with three containers of goods, customs house with a locked cache, container yard, gantry crane, pier, public recycler, four guards who are replaced every 90 minutes of play. Building is not allowed within 10 m of the yard. The Harbor is not a safe zone.

**Crane.** An electric fuse (30 scrap at the Outpost, also found) goes into the box in the customs house; the lever on the quay starts a lift of 44 s. Without power the box hangs still, and it never comes down on a person. The goods lie before its doors. The next box comes after 90 minutes of play, when the player is away and the old one is empty.

**Ship.** Same event, loot and times as offshore. A player on the pier does not stop it. A plate leads from the pier to its starboard stairs. Whoever is on board when it leaves is put on the pier.

**Containers.** The doors of the containers on the ground open and shut with E. Shut and open leaves have solids of their own, and while they swing they block nobody. The save does not remember them. Boxes stacked higher and those on the ship stay sealed. `src/app/SiteFittings.ts`, `src/world/siteFittings.json`.

**Glass.** A pane cracks at the first hit and breaks at the next; a broken one lets shots through.

**Metro.** The house in the yard leads to the deep metro ([METRO.md](METRO.md)). In worlds of revision 15 a slab covers its place.

**Not included.** Fuel pump and workbench (they would change the economy).

**Checks.** `tests/unit/world/harbor-plan.test.ts` (14), `scripts/qa/world/harbor-v22-qa.mjs` (`TIDELAND_QA_PART=yard|ship`). Original, procedural assets; no external sources.

**Light on walls.** The pools of light lie only on the ground; `WallLight` (`src/rendering/lightPools.ts`) gives the walls of `src/world/harborWalls.ts` the light of the same masts, by distance and slant, in one draw call without a light source. Move a container in the Blender script and its place in `YARD_STACKS` has to follow.
