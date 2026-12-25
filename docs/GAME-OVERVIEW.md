# Tideland — overview for independent research

State of the v0.19.0 candidate (branch `dev/v0.19.0-player-experience`), taken from the source code. The published version is v0.18.0. Pictures: the numbered set that comes with this candidate and its index.

## What it is

- **Genre:** first-person survival sandbox for one player, in the browser. Early access.
- **Idea:** land on an unknown shore, gather, craft, build a home, research better equipment and explore an island with abandoned industrial places.
- **Identity:** original coastal-industrial art. Rust is a reference for the quality and interplay of systems only; no Rust assets, code, look or branding are used.
- **Technology:** TypeScript, Three.js, Rapier physics, Vite. Runs without installation. Saves stay in the browser in separate slots. There is no server and no multiplayer.
- **Languages:** English and Czech interface.

## Loop

1. Wake up on the shore with a rock and an unlit torch (right mouse button lights it).
2. Gather wood, stone, fibre, berries and ore. Water comes from collectors and pouches, food from bushes and hunting.
3. Craft tools, a building plan, storage, a fire and a bed.
4. Build a base and secure it.
5. Search locations for salvage, spend scrap on research at the workbench and reach stronger tools, weapons, armour and power.

## Systems in the game

| System | Content |
| --- | --- |
| Survival | health, food, water, stamina, cold, wetness, toxic zone at one location, swimming, diving and drowning, death with a recoverable backpack, bed as respawn point |
| Gathering | trees fall and give wood; stone, metal, sulfur and high-quality metal wear away in visible stages; a red mark on the surface shows the weak spot; plants grow back |
| Crafting | recipes with time and queue, three workbench levels, field processor, campfire and a field kitchen with four meals |
| Loot | blue and yellow barrels, junk heaps, food crates and supply bags by roads and at abandoned places in new worlds; they renew out of sight ([table](LOOT-AND-COOKING.md)) |
| Research | eleven nodes in three tiers, paid with scrap |
| Building | foundation, wall, doorway, door, floor, roof; wood, stone and metal grades (250, 600 and 1000 health); hammer for upgrade, repair, rotation and removal |
| Base | homestead beacon, door locks, generator, switch and lamps, scavenger raids |
| Combat | spear, cleaver, maul, bow with recoverable arrows, revolver and shotgun; armour; head hits; noise attracts scavengers; item wear |
| Creatures | boar, wolf, deer and scavengers; new in this candidate: hare, fox, mountain goat and brown bear by biome, seven kinds of birds, and squirrels, crabs, frogs, butterflies and dragonflies that are not hunted; animals return after about a day |
| World | generated from a seed (words allowed), a square of about 1.66 km including the sea; same seed gives the same island |
| Events | day and night, clear, rain, fog and storm; cargo washed ashore after storms; radio signal from a defeated guard |
| Testing | separate Development Island and a test mode that never writes to the player's save |

## Places

Biomes: coast, temperate forest, grassland, marsh, arid land, mountain and snow. Eight locations have their own model, collisions and three detail levels: coastal utility shack, collapsed relay site (toxic), quarry outpost, overgrown camp, Stormwatch Station, breakwater cargo wreck, tidal survey pier and Highland Relay. New worlds also have seven smaller abandoned places with loot and notes. Natural landmarks: arches, sea stacks, crags, cliffs, ledges and uprooted trees.

## Graphics

- Four profiles: Low, Medium, High and Ultra, and three shader styles that work with each of them: Original, Cinematic Coast and Vibrant Survival. See the [graphics guide](GRAPHICS-GUIDE.md). Measured cost of each is in the [phase 2 log](worklog/2026-12-22/VISUAL-POLISH-PHASE2.md).
- Twelve blended ground materials, detailed undergrowth close to the player, distant mountains, wind in vegetation, moving clouds, less detail with distance.
- Rain wets surfaces, fills hollows and wheel ruts, and wet surfaces mirror the sky. This is a sky mirror, not ray tracing or a reflection of nearby objects.
- Production textures use KTX2 where the graphics card supports ASTC or BC7, otherwise WebP.

## Known limits

- One player only; co-op is planned as a prototype for v0.24.
- Food and hunting are simple: no farming, no animal taming, four meals.
- Building has six piece types and no structural stability calculation beyond support rules.
- The story is told only by places and salvage. There are no quests or characters to talk to.
- Existing worlds keep their island: new relief, woods, locations, barrels and bears appear only in newly created worlds.
- Measurements so far come from Apple M5. Windows results are pending Roman's playtest.

## Questions worth researching

1. Which short-term goals keep players of single-player survival games interested after the first base?
2. How do comparable games make a 1–2 km island feel full without repeating places?
3. Which building features matter most to players before multiplayer exists?
4. What do players expect from graphics settings in a browser game, and on which hardware?
5. How do comparable games introduce research and workbench tiers without a long tutorial?

Planned direction: [roadmap](ROADMAP-WEB.md).
