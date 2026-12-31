## Unreleased — v0.22.0

Outpost & Fauna 2.0, in development, not released. State of each area: [docs/v0.22](docs/v0.22/).

### Features

- Test mode opens every recipe on any world: crafting, building, upgrades and repairs are free and at once. `craft off` brings the real costs back.
- The train cab chimes before points.
- Garden: a large and a small planter, seeds of berries, yarrow and flax, watering can, moisture, four stages of growth, frost and drought, harvest. Rain and a rain collector nearby water the plants. Herbs and berries go on into teas and pills at the mixing table.
- Outpost: a walled trading post beside the road in new worlds. Three traders and six vending machines sell and buy for scrap, with a delivery every 40 minutes of play. Public recycler, workbench, repair bench and fire. Weapons stay down inside: after one warning the guards in the towers open fire and trade closes for five minutes.
- Horses: wild herds on open grass. Feed one three times, saddle it and ride: trot, gallop, jumps, strength and hunger. H calls your horse. Up to four of your own, marked on the map.
- Five new animals: wild hens, vipers, polar bears, crocodiles and sharks, each with its own model, voice and habits. Vipers, crocodiles and sharks warn before they attack.
- Cargo ship: a freighter calls off the island in new worlds, with its place on the map. It anchors for 25 minutes; stairs lead up from the water. Seven crates, guarded decks and a safe on the bridge that needs three minutes. Its lane is a dashed line on the map while it is on its way. In test mode the command `ship` calls it. The horn warns before it leaves, and nobody is lost with it.
- Snake venom drains health for a while; detox pills stop it.
- Harbor: new worlds get a port where the freighter docks. Cranes, containers, a warehouse and guards; a fuse and a lever make a crane set down a box of goods.
- Hot air balloon: craft it, warm it and fly with the wind. Climb and sink to find the wind that goes your way.
- Three large wrecks on the sea bed of new worlds: a broken coaster, a flying boat and a tipped barge. Swim through their rooms; each hides a chest.
- Fishing: seven more kinds of fish, which bite by water, depth, hour and weather, and three baits to choose from.
- Prospecting kit, portable radio and field notebook: find ore, hear of ships, planes and raids, and keep what you have seen.
- Animals and horses leave tracks in snow, mud and wet sand. The notebook reads them.
- Lightning can set trees on fire. In a drought the fire spreads a little; rain puts it out. Buildings are safe. Within two metres of a burning trunk you lose 3 health a second.
- Every station of the deep metro has a tool chest and a food crate behind its doors, every island camp a food crate. Contents and renewal are those of the same crates elsewhere.
- Traders of the Outpost ask for small errands and pay in scrap.
- Deep metro in new worlds: a second, closed railway with two tracks runs below the whole map, also below the sea bed. It joins the Harbor, every small island and both older metro stations. Halls with stairs, a ticket hall, signs, lamps and trains you can drive. [More](docs/v0.22/METRO.md).
- Every small island with a metro has an abandoned entrance of its own look, trees, a few animals and a small camp you can walk through.
- The doors of the Harbor containers open and shut; shut ones stand in the way.
- Windows of the Harbor crack and break when hit. The armoured panes of the Outpost only crack.
- Benchmark: eleven new scenes with the Harbor containers, the Outpost inside, a forest fire in a storm, a dense wood with animals, trees near by and the new metro. Results also show p99 and the five longest frames.

### Improvements

- The map follows where you stand. On the ground it shows no tunnels and nothing of the deep metro; in any tunnel, cave, station or underwater laboratory it turns dark and shows all that lies below, with the passages of caves and mines. The switch between both levels (U) is gone.
- Trains no longer slow down before points, and all four engines are faster: metro 65 km/h (was 45), open cart 83 (61), covered 79 (58), heavy 95 (72) on the fast step. They still slow for tight curves.
- Storms come and go in steps: clouds first, then rain, then the gale. Crowns of trees and roofs keep the rain off, and drops no longer fall through the eye.
- Walls, sheet and floors of the Harbor and the Outpost have plaster, brick, slab and painted sheet.
- The bed of both railways is uneven gravel with loose stones that differ in size and colour.
- Stone, metal and sulfur ores have new models, each with a silhouette and colours of its own. They read better from a distance and at night. Yields and places are the same.
- Wolf, boar, deer, fox, hare, goat and bear have new models with real tufts of fur and better proportions. They turn smoothly, lean with the slope, threaten or look up before they act, and fall when killed instead of vanishing.

- Supply crates carry plates that say what kind of goods they hold and where they come from.
- Traders and guards of the Outpost talk about the weather, the hour and the news.
- Discs of light under lamps show the decks of the freighter and the yard of the Harbor at night.

### Fixed

- Benchmark results of this build carry its version instead of 0.21.0.
- Leaning and forked trees are solid along their real trunk. Nobody walks into the bark any more, where the tree looked torn; twigs right before the eye thin out.
- Metro entrances keep their shape and materials from afar instead of turning white.
- The first opening of the inventory no longer stops the picture for about a tenth of a second.
- A teleport into the metro is no longer taken for a fall through the ground.
- The first Toolbox, medical case or food crate you open no longer stops the game. The first Toolbox took 1.7 s in the test, now 0.04 s.
- Stepping into a side room of the deep metro no longer counts as leaving it. The tunnel could vanish around you.
- E at a door of the deep metro no longer controls a door of the older metro with the same name.
- A running crocodile keeps its tail low instead of lifting it upright.
- A new island that is full of its own crates can be saved again. With the Outpost it stood exactly at the limit, and any further supplies would have stopped saving.
- After the first start the game no longer freezes for up to 8 s when you first look towards an oil rig. The rig appears once the graphics driver has its shaders.
- The save remembers which container doors you left open.
- The walls of the containers, the warehouse and the customs house in the Harbor are lit by the lamps at night.
- On horseback you see your hands and the reins; a saddled horse wears a bridle.
- The three traders of the Outpost wear clothes in colours of their own.
- An unreleased build shows v0.22.0 candidate instead of the published version.

### Performance

- Below ground the surface is left out of the picture: the deep Harbor station draws 134 objects instead of 424.
- Animals further away are animated in fewer steps.
- The physics engine rests while nothing but you moves, instead of going through every solid of the island 60 times a second.
- Shapes that only serve for aiming are no longer part of the drawn scene.
- Riding a balloon, horse, bicycle, boat or zip line no longer makes the physics engine go through every solid of the island twice a step.
- Guards and scavengers are drawn with about half as many calls; the picture is the same.
- From the surface the metro below the Harbor and its trains are no longer drawn: the pier at night draws 392 objects instead of 570.
- Standing on a moving train needs half of the physics steps.
- Measured before and after on an RTX 5060: [PERFORMANCE.md](docs/v0.22/PERFORMANCE.md).

### Save Compatibility

- New worlds have revision 16. Worlds of earlier revisions keep their ground and places. New animals join them too, but dangerous ones on land keep 60 m from what you have built.
- Worlds of earlier revisions do not get the Outpost, the Harbor, the cargo ship, the large wrecks or the deep metro, so that nothing can appear over a base. Start a new world to trade there.
- Notebook, errands, forest fires, balloons and the crane of the Harbor are optional data too. A world of an earlier development build of v0.22 gains the Harbor and the wrecks.
- Horses are optional data as well. Herds also live on islands of revision 7 and newer.
- Gardens are optional data of a station; older saves open unchanged. A save with items of v0.22 cannot be opened by v0.21.

### Known Issues

- The first start takes longer than in v0.21 (31 to 35 s instead of 23 until the world is ready on the test PC), because more shaders are compiled. The menu appears earlier. Later starts are quicker. After a first start the oil rigs appear on the horizon only some 10 to 20 s later.
- The Outpost at night and the yard of the Harbor run about 15 % slower than before the hotfix (still about 145 FPS or more on High, RTX 5060), mostly because there is more to see. Other places are about the same.
- The first visit to the pier of the Harbor has one hitch of about 0.1 s.
- Containers stacked above others and those on the ship stay sealed.
- On a moving train the physics engine needs about 2 ms a step while you stand, and 4 ms while you walk about.

## v0.21.0 / EA-21.0 — Survival 2 (2026-12-29)

Survival 2.0: [plan](docs/V0.21.0-SURVIVAL-2-PLAN.md) · [what is done and open](docs/v0.21/BACKLOG.md).

### Added

- Inventory, crafting and research with search, favourites and clear reasons; seventeen survival items, blueprints, fuses and access cards.
- Small Oil Rig and Large Oil Rig (new islands; worlds of earlier revisions stay as they are). The large rig was planned for v0.22.
- Weapons with parts, rifle cartridges, armour, protective suit; armoured grade, barricade, trap, turret and raids. Planned for v0.22 as well.
- Two ventilation shafts on the Large Oil Rig: open the grate with E and crawl to the next deck past the guards.
- The inventory shows your character in 3D: drag to turn it, and what you wear is seen at once.
- Your own shadow on the ground, from the sun and from the nearest lamp or fire at night.
- The two oil rigs of a new island stand on opposite sides of it. Islands from before keep theirs.
- Light switches at stops, on the petrol station and in the rooms and on the decks of both oil rigs.
- New models of the scavengers, lookouts and guards, each with two faces. The tin helmet, the plate kilt and the metal face mask became the dockhand helmet, the plate apron and the louvred face guard.
- Metro: doors open to technical rooms, stores and niches; each station has a light switch that the save remembers.
- Sparks from the wheels when a train brakes hard.
- Living map, cabs of four engines, ice, new music and sounds, crouch on C, console commands.

### Final polish and Stage T

- Save export/import as JSON, with an exact copy of older saves before the first overwrite.
- Snow and mud footprints, puddle ripples, cold breath and frost on train windows.
- Stage T adds visible ballistics and impacts, cover selection, flanking and tactical coordination. NPC aim and healing have visible interruptions.

### Changed

- The menu can be used at once; the island is prepared behind it with its progress shown, and a world opens when it is ready. Settings chosen meanwhile are kept.
- A new game on the prepared island opens without waiting for laboratories, vehicles and their shaders: they are finished before.
- Rigs and laboratories have a new look: wet and rusty legs, gratings you see through, deck numbers, a yellow helipad, pipes, tanks, steam and alarm beacons; ports into the deep, colours for each section, puddles and instruments.
- New entrance houses and benches of the metro; concrete collars close the mouths of the tunnels; rails bend smoothly.
- Laboratories carry position lights and are seen from much further in the water.
- More foam on the deep sea; floating crates ride the waves.
- Three.js and the physics engine are files of their own.

### Fixed

- FPS crosshair raycasts use a simple character box instead of every animated triangle and detail level.
- SteadyBatch uploads index textures for single-piece batches; terrain and transport preparation use incremental steps.

- A pack lost on a rig or in a laboratory stays there instead of moving to the coast.
- No water effects on the stairs of a metro station below the level of the sea.
- An open cab door leaves the way free. Flying below the ground no longer draws the island from below or prepares new shaders.
- Steps on armoured floors sound like metal.

## v0.20.0 / EA-20.0 — World & Survival Overhaul (2026-12-27)

[Release notes](docs/releases/v0.20.0.md) · [Development plan](docs/V0.20.0-WORLD-SURVIVAL-OVERHAUL-PLAN.md).

### Added

- Benchmark: seventeen new scenes with trains, the metro, a zip line, a boat, a dive, a laboratory, snowfall, a supply plane, rivers, roads and the Development Island. They run in a grand test of 31 scenes or in a choice of your own, put together by tapping previews. The quick and the cinematic test stay as they were, so older results remain comparable.
- Snowfall (islands of v0.19 and later): clouds come first, flakes grow and thin out again, snow gathers on ground, rocks, roads, roofs, trees, stations and buildings and slowly melts. Mountains and the north get snow where the south gets rain, rooms stay dry, and the cover is saved.
- The menu is ready sooner: hands load beside the island and the shaders of the torch are prepared behind the menu.
- Sun rays fall through the waves for a diver, by the sun, the depth and the weather.
- Development Island: zone W shows snowfall in all its stages from the panel.
- Development Island: paths, timber steps and finger posts join all test areas, the station, the metro, the lighthouse and the other places. Flying across it no longer stops for a moment when something is seen for the first time.
- Trains run on when the driver lets go of the lever, brake before anything on the track and stop by themselves once nobody is aboard. A and D choose the branch at the next points, and there is a fourth step of power.
- Zip line: hands hold the bar, the ride is smooth and the body swings with it. Wheels of trains strike the joints of the rails at their real speed.
- Bicycle: found by the roads or made at workbench II, faster on asphalt than on grass or sand, with a brake, a bell and a place in the pack.
- Sea water can be filled into a pouch and boiled into drinking water. The sea itself is not for drinking; rivers and lakes still are.
- The map shows the boats and bicycles you have used.
- Development Island: a deep sea with a beach, one of every craft, diving gear, a complete laboratory and a bicycle route. In Fly Mode J leads into the nearest laboratory and back, N names its rooms, entrance and joints.
- Boats on islands with a deep sea: kayak with a paddle, motor boat, fast boat and a one-seat submarine with sonar. They wait at landings round the coast, carry goods, burn fuel, wear and are repaired with a hammer. The submarine moors in the pool of a laboratory. A folding kayak can be made and carried.
- Diving tank, mask and fins: eight minutes of air, a clearer view and a third more speed. Tanks are filled at a bench for 1 fuel or in a laboratory with power. Worn things can be taken off in the inventory.
- Deep sea with plants, rocks and fish, and laboratories on its bed: swim up through the pool, bring the power back and open the store with an access card. The map shows the plan of every floor. Every new game has it; saved games keep their island.
- The map in the Development Island panel shows the land closer and its zone buttons no longer cover each other.
- Grass gives way round things lying on the ground, so that small items are not lost in it.
- Fly Mode goes through the ground: the metro, tunnels, stations, trains and caves are seen from below, from the side and from afar. K makes the ground see-through or hides it, N marks the line and names the stations. Testing Mode only.
- Every new game gets the island with roads, a railway, a metro and caves. Saved games keep their island.
- Development Island: a new land in the east, reached by road, with a closed railway, a freight terminal, every engine and wagon, a metro station, a river with three bridges, a lake, petrol station, lighthouse, substation and a supply plane on call.
- Reeds carry slim cattails, moss and grass no longer lie on white snow, and the lamps of stops and of a powered petrol station light the ground at night.
- Trains (new worlds): three workcarts, a heavy locomotive and seven wagons with their own models, a clear view from the cab, working gauges, display and levers, coupling and releasing, drops on the windows in the rain, real freight that shows and weighs, engines and horns from real recordings (CC0) and lamps on the track.
- Crafting takes material from your own chests within 8 m and shows how much; Settings can switch it off.
- Zip line between two posts, water wheel for rivers, barrel fire and pry bar. Lids of chests and crates open, and an emptied crate stays open for a while.
- Binoculars name what they are aimed at, with its distance.
- Nailed crates that need the pry bar and cargo drifting on the sea (same test worlds).
- Lighthouse, petrol station and substation (same test worlds): mend the substation and the pump gives fuel and the lighthouse shines. A supply plane drops a crate by parachute, with smoke and a mark on the map.
- Island map: levels Surface and Underground (key U) with stations, metro entrances, tunnel mouths, points and moving trains (same test worlds).
- Stations (same test worlds): car parks joined to the road, furnished metro halls, a freight terminal with a store, and second tracks where trains pass each other.
- Settings → Graphics → Shader styles: Ultra Atmosphere, with layered clouds, stronger sun shafts, morning mist and more puddles. Original stays the default. Visual research by Antigravity.
- Settings → Graphics → Vegetation Distance: Low, Medium, High, Ultra. It sets how far grass, herbs and bushes are drawn, belongs to every graphics profile and is saved. Settings saved earlier get the level nearest to their old number.
- Building: triangles, stairs, ramp, windows with shutters, half and low walls, frame, hatch and a foundation on piles; pieces need support and fall with a warning. Shift+Q goes back through the pieces.
- Being built, only in test builds with `?world=13`: a deep and wide sea with plants, rocks, fish and light of the waves on the bed.
- Items, stations and food of the first v0.20 list, with their own models, icons, recipes and sources; wind and sun power with a battery; charcoal, sulfur and high quality metal.
- Red barrel, large crate, tool chest, medical case and sunken chest on new islands.
- Shelter from rain and cold, sorting, base overview, a pinned goal. Trees grow back and ore returns out of sight, never near a base.
- Development Island: yard M with every new item, station and building piece.
- Every item is seen in the hands: 53 materials, ammunition and building kits show their own model instead of empty gloves.
- Optional base upkeep, off by default: buildings near a Homestead Beacon use a little material from its chests each day; unpaid pieces wear, but never fall.
- The window of a switch, source, battery or lamp shows supply, demand and batteries of its network.
- The needle of a battery shows its charge and the grindstone turns when a repair bench is used.
- Development Island, yard B: medicinal herbs and mushrooms.
- New islands have up to three freshwater lakes and rivers that run down to the sea. Drink from them, fill a pouch or jug, swim; the map shows them. Islands of existing saves stay exactly as they are.
- New islands have a roadside garage, a boat shed, a field clinic and two sunken fishing boats, each with its own loot, collisions and a place on the map.
- Development Island: the four new places, and yard N with a lake and a stream.
- Fishing in rivers, lakes and the sea: a rod with bait, a strike at the right moment and a line that breaks when it is only pulled; which fish bites depends on depth, current and the time of day. A fish trap works on its own for bait. Every place has a small stock that runs out and comes back with the time of play. Fish are roasted on a fire or a camp stove. Perch and trout can be seen in lakes and rivers.
- Picked plants no longer grow back through a floor or a chest; around a house they still do.
- In new worlds: the metro is dark between its lights, with tired tubes, red emergency lamps, damp walls, puddles and drips, pipes and service doors, boards with the next stations, echo and a far hum. Daylight reaches the entrances by day only, and the light changes gradually on the stairs.
- In new worlds: a network of roads with bridges, guard rails, signposts, power lines and wrecks; a railway round the island with two metro stations, and a work train to drive; caves and old mines with ore, loot and rock you can walk into (bring a torch); loose stones, fallen branches, ore chips and water mint to pick up.

### Fixed

- Laboratories: floors, shelves and everything else that faces up is grey again instead of bright green (a fault of this development version).
- River mouths: the sea no longer ends in the river with a hard straight edge.
- Road bridges carry the same asphalt as the road, join their banks without a step and have girders below.
- Level crossings: asphalt up to the rails at the angle of the road, a board with two warning lamps, signs towards the driver, a weighted barrier. It opens once the last wagon is well past. Viaduct railings no longer bar the road.
- Guard rails end at the bridge instead of running on under it through the water.
- Rivers of the Development Island reach the open sea.
- The lighthouse roof is closed from inside and its walls are painted.
- No bright rectangles on walls of the metro stairs, a lamp over the turn of the stairs, and no holes in the ground at tunnel mouths.
- Foam in a storm lies in torn streaks on the backs of the waves. Whole fields of the sea turned white like ice before.
- In new worlds: no more views under the map along the railway, at its stops, stairs and tunnel mouths.
- Rivers and lakes no longer hang in the air where the bank is lower than the water.
- No rain falls inside caves and tunnels.
- The sea no longer comes up through the beds of low lakes, and no wedge of sea runs up the rivers. Rivers pass into the sea in level, colour and foam. On new islands the banks are smooth, without triangles along the water.
- `npm run dev` starts like the published game: waking up on the shore and the new hands no longer need a switch in the address.
- When the model of the hands fails to load, the game tries again instead of keeping the first hands until the page is reloaded.
- A long game could no longer be saved once more than 500 things lay on the ground: arrows, spoils and leftovers were not counted. Small piles of the same item now join when the limit is reached.
- Automatic saving no longer reads and checks all five slots each time; after a simulated game of 200 days a save takes 17.5 ms instead of 56.8 ms on the M5.

### Changed

- New islands load a little faster: seating the rocks takes about a third of the time, with the same result.
- The crafting list starts with the hatchet, pickaxe, campfire and sleeping roll; what still needs research comes last. A recipe says which bench it waits for instead of only "locked".
- The research tree can be used without a mouse. Stations close by open from the inventory.
- Plants bend in one wind direction; before, each one had its own.
- Shaders of coloured shadows, animals and water are prepared during loading instead of on first sight.
- Grass, herbs and bushes no longer appear right in front of the player. Every plant grows in by its own distance, detail levels blend into each other, and the ground on the way of a runner is planned ahead. Plants stand where they stood.
- The old slider "Foliage draw distance" now sets trees only and is called Tree distance.
- New stations show their range and links while being placed.
- The ground is drawn in tiles from front to back, equal crates and barrels in one call, and grading shares a pass with the output. On the M5 (High) the graphics card needs about 10.3 ms instead of 11.6 ms; the picture is the same.
- The menu is ready about 0.8 s sooner on the M5; the islands are the same.
- Large bases cost far fewer draw calls (400 pieces: 623 before, 20 now), and the first placed wall no longer waits for its shaders.
- Schools of sprat, mackerel and cod swim around a diver and part when the diver comes near.
- The sea ends softly on the beach: shallow water shows the wet sand, foam lies on the edge and low waves run in, higher in a storm.
- Smoke of fires, stoves and generators is soft, follows the wind and glows above a fire at night.
- Wooden and stone models get wet: a mistake in their surface kept every model with packed textures dry in v0.19. Porous ones turn darker, metal shines.
- Sheet metal walls show a blurred sky instead of staying almost black.
- Messages in the inventory stand in its header and no longer cover the filters of the crafting list.
- A change of weather gathers pace slowly instead of starting at full speed.
- Doors, shutters and hatches turn when they open; walking through never waits for them.
- Support posts of upper floors no longer run through the rooms below them; they stand only where nothing carries the floor.

## v0.19.0 / EA-19.0 — Player Experience (2026-12-25)

Pictures: [v0.18 → v0.19 gallery](docs/V0.19-GALLERY.md). Results and limits: [release notes](docs/releases/v0.19.0.md).

### Added

**Graphics**

- Shader styles in Settings → Graphics: Original (default), Cinematic Coast and Vibrant Survival. They are separate from the quality presets, change at once and are saved. Both new styles bring layered moving clouds with bright edges, a richer night sky, livelier water without a repeating pattern, sea spray, light through leaves, and larger puddles. Light shafts need High or Ultra.
- Rain with depth, wet ground, standing water and sky reflections. Storms with wind gusts. Soft sun glare on High and Ultra.
- Ultra preset with finer ground, longer shadows and detailed trees farther away. Compressed KTX2 textures with a WebP fallback.

**World**

- New worlds: rock arches, sea stacks, crags and hills, denser woods, undergrowth by biome and roads that follow the ground. Existing worlds keep their island.
- All eight locations have their own model, collisions and detail levels in new worlds.
- Hare, fox and mountain goat; brown bear in new worlds. Small flocks of birds.
- World seed accepts words. A new world starts at a safe place on the shore; an empty seed is random.

**Player and interface**

- New first-person arms and tools with their own animations. The torch is lit and put out with the right mouse button.
- Spatial audio: sounds have a place and distance, with sea, wind and rain around the player.
- Harvest feedback: dust, sparks, camera response and a red mark on the weak spot.
- Guidance for the first shore, tools, smelting, building and a lost pack.
- New interface: menu, inventory, crafting, map, stations, research, settings, controls and death screens.
- Search in Settings (Ctrl+F or /) in English and Czech. FPS limit.
- `testmode on` in any world: god mode, flight, time, weather and travel. The save is untouched. See [console commands](docs/CONSOLE-COMMANDS.md).

### Changed

- Terrain, plants, trees, rocks, ores, driftwood, berries, animals, stations, building pieces, dropped items and hand tools use a new art set.
- Ores get smaller as they are mined. Grass gives way to the player. Palms grow only on the low shore.
- Movement: responsive walking, sprinting, crouching and jumping, with even mouse look.
- The menu and loading share one sharp coast picture with moving water, wind and light.
- Motion blur is off by default and no preset turns it on. Saved settings have it turned off once.
- The Development Island uses the art of the main island, with zone signs and a map with zones.
- Startup: shared textures, shaders linked behind the loading screen, map drawn in idle time.

**Final hotfix (2026-12-24)**

- The workbench opens straight on a drawn research tree: every research and recipe as an icon, lines for the real dependencies, locked, available and finished states, search, pan and zoom, and buttons for benches I, II and III. A click shows picture, description, price, bench and conditions. Crafting is a second tab of the same screen.
- Barrels and junk heaps show their hit points, for example 42 / 50 HP. Each kind has its own maximum: blue barrel 50, yellow barrel 35, junk heap 40. Better tools take more per blow. Damage is saved; older saves load as before.
- The survivor gets up with both hands pushing against the ground, slopes included, and takes the item again afterwards. With camera shake off, or with reduced motion set in the system, the view stays calm.
- The colour and material samples on the Development Island carry a name plate; aiming at one shows its material, purpose and whether it is the original or a candidate.

**Last package before the playtest (2026-12-24)**

*World*

- Denser and more varied woods in new worlds: about 3,800 trees instead of 2,900, in groves with glades between them. Alder and willow at the marsh, leaning pines on the coast, aspen, rowan, saplings and groups of bushes. Trunks always leave room to walk through. Older worlds keep their trees.
- Blue and yellow barrels stand beside roads and at abandoned places, with junk heaps between them. Food crates and supply bags lie at wrecks, camps and houses. They hold scrap, parts, canned food and water, and come back out of your sight and away from your base. [Contents, chances and times](docs/LOOT-AND-COOKING.md). New worlds only.
- Squirrels, crabs, frogs, butterflies and dragonflies, also in older worlds. They react to you, the time of day and the weather. They are not hunted.
- Several birds can sit in one tree, each on its own place. A place is kept for a bird that is still flying to it, and birds leave a felled tree.
- Fallen branches, windthrown trunks, posts and signs are solid in their visible shape.

*Player*

- Swimming arms: alternating strokes on the surface, wide strokes under water, slow movement when still. The speed of the strokes follows the real speed. The held item is put away and returns on land; the active slot stays.
- The weak spot is a plain red cross without a ring. A precise hit always gives more than a plain one and has its own sound.
- The frame counter and F3 separate the time between frames, processor time and graphics time. With VSync off they say how many frames the screen can show at most.

*Crafting*

- New models and icons of all three workbenches.
- Field kitchen: goulash, stew, berry soup and meat, cooked one after another from ingredients and wood.
- Reinforced chest with 36 slots. Its recipe used to make a second plain storage box.

*Map*

- The map (M) shows shaded relief, fine contours and the depth of the sea, and stays sharp at every zoom. Seven layers can be switched on and off.
- Up to 24 own markers with a name and an icon: right click, the button, or N. They are saved with the world and the nearest three show on the compass. Right click no longer clears the target; the button on its card does.

**Last hotfix before the release (2026-12-23 and 24)**

*World*

- Swimming: wading, swimming on the waves, diving with crouch, air, drowning and climbing out at a bank. A current turns you back at the end of the map.
- A new survivor wakes up lying on the beach. Any key skips it; it can be switched off.
- Seven abandoned places in new worlds: forest cabin, guard shelter, collapsed warehouse, coast station, camp, lookout and overgrown house. They hold loot and notes that point to each other.
- Seven kinds of birds with their own voices. Gulls circle and rest on beaches, songbirds, ravens and owls sit in real trees, buzzards soar over mountains.
- Lightning with thunder that arrives later from afar. A setting reduces flashes.
- Falling leaves in the wind. The ground gets wet, puddles form and dry with sun and warmth.
- Rain collectors hold water: rain fills them, drinking and pouches empty them.
- Picked plants grow back after about a day and a half of play, animals return after about a day, scavengers after a day and a half. Only out of your sight. Trees, ores and island crates do not renew.

*Player*

- Throw stones, wood and other loose items with the right mouse button. E picks up everything on the ground.
- Frame counter with average, slowest 1 %, frame time and measured graphics time; its size can be set.
- Benchmarks walk at eye height. Cinematic has 14 scenes of 20 seconds from sunrise to night, Quick has 6. Route version 6.0.0, Quick protocol 5, Cinematic protocol 6. Older results stay in the history and are not comparable.
- The death screen says what killed you.

*Sound*

- Footsteps by surface, tools by material, weather, water, building, inventory, animals and nature. All sounds are made by the game; [list and rules](docs/AUDIO.md).

*Development Island*

- Rebuilt on 512 × 512 m with separate yards for collisions, water, building, resources, sound, light, styles and all abandoned places. Shift+F3 opens a map with travel, weather, time, sounds and supplies. See [its guide](docs/DEVELOPMENT-ISLAND.md).

### Fixed

**Release closure (2026-12-24)**

- Without a graphics card, or with hardware acceleration switched off in the browser, the game could stay on the loading screen for minutes. The moving coast picture took all the time of the graphics process. It now waits for its own last frame, rests after a slow one and stays still where it is too much.
- Development Island: candidate soils show on the terrain again instead of failing to compile.

**Final hotfix (2026-12-24)**

- A precise hit on the red cross no longer makes the game stutter. The longest frame after it was 24 to 35 ms longer than a calm one on ores; now about 5 ms, the same as a plain hit. The higher reward and its own sound stay.
- Messages such as "missing: water" were blurred behind the kitchen, other stations and the map. They now lie on top.
- Kitchen: the switch and the status sit in one bar at the top instead of under the recipes, all eight slots are in one row, and ingredients are larger. F3 uses the type of the game, in a readable size.

**Last package before the playtest (2026-12-24)**

- Closing the map and opening a crate at once could leave the crate without a mouse cursor.
- The first falling leaf no longer compiles a shader during play.
- The F3 panel no longer covers the current task. The robin has a rusty breast and a pale belly instead of a bright orange body.

**Last hotfix (2026-12-23 and 24)**

- The red weak-spot mark lies on the surface you see and can reach, on every ore and tree.
- Boulders, ores, cliff slabs, small rocks, logs and driftwood are solid in their visible shape. Plants, trunks and ores no longer grow through each other.
- The starting rock gets blunt but no longer breaks. Without any tool there was no way to get another one.
- Buttons of the Development Island panel no longer move while its figures change.
- The first near sound after the start of the game already has a direction.
- A weapon keeps its loaded rounds when it is dropped, stored or left in a lost pack.
- Research shows exactly the recipes it unlocks: Field Engineering no longer promises storage and the processor, which never needed research; Advanced Fabrication lists the Homestead beacon.
- The revolver on the ground and its icon match the one in the hand. Tents in older worlds have woven canvas. The Development Island uses current rocks, pebbles, kelp and branches.
- The menu picture moves again without slowing the loading.

**Final integration (2026-12-23)**

- The console (F10, F1) no longer opens the pause menu. The game runs on behind it, unless it was already paused, and the mouse returns to the game when it closes. It does not cover other menus.
- Sunset has its warm light. A mistake in the evening calculation had switched it off.
- Distant rain no longer forms a visible grid.
- Distant rocks no longer disappear at the edge of the view after a small turn.
- Tree crowns no longer turn silver against the sun.
- The moving picture behind loading and the menu no longer draws more than 200 times a second. On very fast displays and in benchmarks it slowed the loading.
- The highest benchmark FPS is no longer distorted by zero-length frames.
- Loading steps and a few settings labels are translated into Czech.
- A clean install works with current npm versions: three missing platform entries were added to the lock file. No package version changed.

**Playtest hotfixes (2026-12-22 and 23)**

- Turning is even at high frame rates, also with VSync off.
- Rocks, cliff slabs, ores, logs and driftwood sit in the ground on both islands and in older worlds.
- Brown squares and white shapes on the Development Island are gone.
- Trees no longer push the player away; fallen forest logs are solid.
- A world opens again after a session on the Development Island or in the test world, without reloading the page.
- A benchmark that loses focus measures that scene again. Results are stored in the history and can be imported again.
- Taking out the torch no longer compiles a shader. One texture per opened world is no longer kept in memory.

**Earlier in development**

- Aim, shots and sight lines no longer pass through gaps between planks.
- The player no longer sticks to ceilings; held keys and mouse look stay reliable after losing focus. Ctrl+W no longer closes the page during play.
- Distant trees keep their crowns. Station panels keep their buttons while they refresh.
- Czech names under the crosshair and Czech reasons for refused building pieces.

### Known limits

- Roman played it on Windows with an RTX 5060 on 2026-12-24 and reports that everything works. No frame times were recorded.
- High on Apple M5 has a preliminary GPU limit of 14.5 ms (p95; reference 12.5 ms). The last five runs of the final build were under it (12.7 to 14.5 ms); the older median limit of 11.5 ms is exceeded (12.1 to 12.3 ms).
- Light shafts and colour finishing of the styles need High or Ultra. On Low and Medium the styles change light, sky, water, ground and leaves.
- A browser cannot turn off real VSync.
- An old save keeps its island, so it does not get the new land, location models or abandoned places.
- The reference island 731942 starts on its clearing; every other seed wakes you on a beach.

## v0.18.0 / EA-18.0 — Living World (2026-12-17)

- Integrated `128 m` spatial tree cell culling, per-instance authored LOD transitions with immediate camera-pose invalidation, a 360° nearby shadow-caster keep ring, and exclusive falling-tree instance ownership while preserving save, collider, harvest, and LOS parity (`RB-1`, `CP03`).
- Updated Revision-6 ordinary worlds with coastal `swashWet` sand sheen (`roughness = 0.24`), storm splash opacity tuning (`0.23 + storm * 0.12`), Tech Tree saved-world reload canvas-focus recovery (`GameApp.start()`), `FrameIntervalMonitor` live stall preservation, and verified Original (`CP04`) terrain default.
- Added an isolated Development Island `tree_small_02` lit/fogged billboard impostor tier (`26/22 m` hysteresis), expanded hybrid ETC1S+UASTC KTX2 coverage to 60 variants across seven additional material families with WebP fallback and consistent tree-bark LODs, and improved `F4` LookDev status/accessibility feedback (`CP03`, `CP05`, `CP08`).
- Added isolated `waterCandidate` / `atmosphereCandidate` preview modes (Beer-Lambert shallow-water absorption, coastal swash surge, low-sun Mie scattering halo) and an isolated reversible biome diversity layer (`CP07` `WorldDiversityLayer` with strict single-LOD `LOD1` landmarks).
- Added three-tier CI routing (`Quick CI`, `Subsystem QA`, `Full Release QA`), GPU `EXT_disjoint_timer_query_webgl2` validation, `.gitattributes` LF/binary protection, and cross-platform hardware QA checks.

### Compatibility and validation

**Published 2026-12-17** as tag `v0.18.0` (→ `fc9b003e4ceab996e33f5c509e1cdb6036b8a124`, annotated 2026-12-17 14:17 CET; GitHub Release `Tideland v0.18.0 / EA-18.0 — Living World` published 2026-12-17 13:20 UTC; `main` presentation commit `5cc1fd4f06699f680f50f5bd989085b293e9301a`). It was developed on the now-historical branch `dev/v0.18.0-living-world`; the validation notes below record the pre-publication evidence. Pre-bump candidate `a842a506a91f506d75d73000fcfd157306a7902e` passed CI #356 (`26/26` applicable jobs, `2` skipped by PR/dev routing). Local clean-SHA validation passed `95/95` Vitest files (`808/808` tests), `tsc --noEmit`, production `VITE_TIDELAND_QA=0` no-QA-bridge check, and M5 hardware regressions (`CP03/CP05`, `CP06`, `CP07`, `RB-1`). **Apple M5 Metal (`a842a506` controlled):** `PASS WITH WARNINGS` approved by Roman (`cold-1` `17/17` at `5451 ms`; all GPU `7.810–9.634 / 9.844–11.792 ms`, `-26.0%` triangles vs `v0.17.0`, texture estimate `27,262,076 B`, and `inGameStartupMs` `182–227 ms` passed `7/7`; `6/7` back-to-back runs exceeded `menuReadyMs <= 5500 ms` under fanless battery passive scaling + `compileAsync` `2 s` timeout; startup optimization moved to `v0.19.0`). **Windows NVIDIA RTX 5060 (`d3d11`, separate platform):** headless `1280×720` `world-performance-qa` (`2.426 / 3.830 ms` GPU `p50/p95`, `120` samples) and `1080p High` session (`262.3 RAF FPS`, `188 FPS 1% low`, `Tech Tree 50/50`, manual test PASS; raw unpushed Windows session logs reside on the Windows host). Roman completed visual review (`13/13` screenshots PASS) and manual Pointer Lock / gameplay verification (`PASS`). Release policy required GitHub Actions `tier=full-release` QA on the final bumped candidate commit before merge or tag creation.

### Known limitations

Isolated candidate previews (`CP03` impostor, `CP05` 7-family KTX2, `CP06` water/atmosphere candidates, and `CP07` biome diversity) remain disabled in ordinary worlds per Roman's explicit decision. `searsia_lucida` (`71,538` triangles per plant) awaits decimation before any future promotion. Cold `menuReadyMs` optimization is deferred to `v0.19.0`. Software-rendered cloud CI is functional QA only and never represents hardware performance.

## v0.17.0 / EA-17.0 — World Overhaul (2026-12-13)

- Added a permanent, save-isolated Development Island with six review zones, reversible material and model previews, and a temporary Test World.
- Introduced 61 source-backed material candidate profiles, a shared material pipeline, independent texture/model quality and filtering controls, and a two-material KTX2 pilot with WebP fallback.
- Added reversible rock geometry, vegetation and prop candidates, terrain blending, lighting, shadow, post-processing, atmosphere and water previews. Original normal-world asset and rendering defaults remain active.
- Added Developer Tools 2.0: F1 console and suggestions, F3 compact statistics, Shift+F3 diagnostics and F4 LookDev, with save and input protections.
- Restored grass after foundation and station removal, fixed preview resource ownership, camera stability and save-slot loading; isolated the unrestricted browser QA bridge from public builds.
- Added opt-in terrain tiling and six-way material QA, plus vegetation and historical compatibility validation. No measured displayed-FPS improvement is claimed.

### Compatibility and validation

Pre-version-bump source `8900989b5f3bbe4caf0cbe7858388b9996c3d0b7` passed [CI 49126002312](https://github.com/rsvora-bit/Tideland/actions/runs/49126002312): 15/15 jobs, 709/709 unit tests in 80 files, build, world/save/interface, rendering, all six material shards, vegetation, 16 historical worlds and two copied baseline saves. Local focused gallery QA confirmed all 61 surfaces, 0 m camera deviation and 261,444,952 bytes of estimated decoded maps. Software-rendered functional QA is not a hardware performance result. Independent Gemini audit findings were triaged and implemented where justified; remaining ownership and optimization items are recorded in the audit worklog.

### Known limitations

Normal-world defaults remain original; selected external assets and rendering profiles are reversible review candidates, not an approved global art replacement. `pine_tree_01`, broader KTX2 coverage, spatial vegetation batching and distance-based LOD remain deferred. Terrain tiling remains dev-only; M5 and RTX 5060 observations establish geometric culling, not a displayed-FPS gain. Historical dependencies contain audit advisories; immutable historical source is preserved. The current candidate's dependency audit reported zero advisories in the complete and runtime-only trees.

## v0.16.0 / EA-16.0 — Interface & Benchmark 2.0 (2026-12-06)

- Reworked Settings, map, Tech Tree, workstations, HUD, inventory, crafting, save browser, pause menu and main menu with clearer hierarchy, navigation and responsive layouts.
- Added Quick and Cinematic benchmarks with six repeatable seeded-island camera routes, scene timing and weather, frame-interval statistics, isolated local history, and bounded JSON import/export.
- Improved benchmark route safety, cancellation and state restoration while preserving the existing world generator, gameplay balance, save schema, save slots and localStorage keys.
- Preserved English and Czech localization, keyboard/mouse controls, pointer lock and reduced-motion behavior.
- GitHub Actions CI #186 passed on exact candidate `238a3fd805c5b4589a8c6efb0a7a985016e33d41` (5/5 jobs); historical archive QA covered all 15 semantic versions.
- CP29 targeted Tech Tree QA passed 49/49 in Chrome 158 on the candidate, using WebGL 2 ANGLE / NVIDIA RTX 5060 / Direct3D 11.
- Three real player saves (v0.12.0, v0.11.0 and v0.9.1) passed isolated load/save/reload checks with inventory and structures preserved; small position shifts are recorded in the CP25 report.

### Performance evidence and limitation

- CP29 repeated the static menu-preview comparison with VSync off and five 15-second measured runs per version in alternating A/B order. Mean callback FPS was 242.12 for v0.15.0 and 242.41 for v0.16.0 (+0.12%); p95 callback interval was 19.28 ms for both, and mean 1% lows were 45.78 and 45.30 FPS.
- The run order had a pronounced effect: the first build measured in a pair generally scored about 248 FPS and the second about 238 FPS, regardless of version. CP29 therefore does not establish a performance gain. The earlier −8.48% VSync-on result was not reproduced as a stable version-specific regression; its cause remains unknown.
- These are browser `requestAnimationFrame` intervals from a static main-menu island, not GPU timer queries, physical display-presentation counts, or active-gameplay measurements. The result cannot rule out gameplay-specific performance risks. Raw CP29 data are retained in `docs/evidence/cp29/ab-benchmark.json`; screenshots and context are linked from `docs/CP29-REPORT.md`.
- CP25 and CP29 benchmark results remain unpublished in the public website data.

### Release status

Published on 2026-12-06 via PR #23; immutable tag `v0.16.0` points to `6a8b66efd501abdfd157e0f6843e33960fa7e595`. CI #187 passed full QA on `7b4e8b8`; CI #188 verified the subsequent CI-only change `d3eebdd`, and CI #189/#190 passed. Pages #63 initially deployed the latest game before the tag was present. The owner confirmed the live game loads. Archive publication is being repaired; a new Pages run and URL verification are required. The CP29 performance limitations remain applicable.

## v0.15.0 / EA-15.0 — Foundation Overhaul (2026-12-05)

- Integrated unreleased water and weather work while retaining historical world generation identities.
- Protected normal saves during Testing Mode, loading and failed world replacement; made slot replacement atomic.
- Refined live-world menu, staged loading, save browser, HUD, inventory, crafting and equipment condition display.
- Separated frame scheduling and improved mineral surface detail, coastal lighting, stable shadows and weather light attenuation.
- Added full historical archive validation and browser compatibility checks; preserved previous tagged releases.
- Baseline 0215095: 616 unit tests across 64 files, build, World QA, Save QA, all 14 historical browser worlds, both copied v0.14.1 fixture saves and unchanged historical refs (CI #174 / 47490061831).
- Published as v0.15.0 on 2026-12-05: https://github.com/rsvora-bit/Tideland/releases/tag/v0.15.0. The separate pre-bump preview was playable; historical archive compatibility passed on CI #174. Matched hardware performance and actual owner-save migration were not measured as part of this checkpoint.

## v0.14.1 / EA-14.1 — Physical World & Foliage Stabilization (2026-10-08)

- Kept generated collision proxies stable across visual LODs and added live four-side movement checks for every major boulder variant.
- Preserved authored tree material groups during batching so foliage and bark receive the correct shared materials and vertex colors.
- Varied generated meadow grass silhouettes while keeping the geometry budget unchanged; added focused regression tests.
- No save schema, world-generation identity or gameplay resource state changed. Validation: 537 unit tests, production build, world-art/save, collision, tree-culling, Testing Mode and matched Chrome/Metal HIGH performance checks passed.

## v0.14.0 / EA-14.0 — Visual Fidelity & Physical World Overhaul (2026-10-07)

- Improved weathered PBR detail for wood, metal, rock and terrain, with reduced texture stretch on steep ground and restrained biome-aware moss, mud and snow variation.
- Aligned major rock, tree, station and shipwreck collision proxies more closely with rendered geometry; added F3 collider, bounds, grounding, nearby-asset and LOD inspection tools.
- Refined instanced tree variants and wind response, fractured outcrop silhouettes, climate-aware decals, distant mountain depth and underwater readability.
- Added gradual surface drying, rain-responsive world materials and batched exhaust/smoke feedback for active generators while preserving existing save and world-generation identities.
- Validation: 530 unit tests, production build, screenshot-free movement/build/save, world-art, world-generation/map/weather, Testing Mode, death/Lost Pack, Recycler, menu/settings and world-asset browser checks passed. Matched Chrome/Metal HIGH performance against archived v0.13.0 remained within the target regression budget.

## v0.13.0 / EA-13.0 — Gameplay Depth, World Polish & UI 2.0 (2026-10-07)

- Anchored gathering weak points to real hit surfaces and kept follow-up targets close in height; grounded world props and added collision to rain collectors.
- Added derived collidable supports below raised floors and clearer snapped/ready building placement feedback without changing saved structure layouts.
- Added selectable, gently animated menu island scenes; grouped F3 developer controls by workflow and replaced the berry-like metal-fragment icon.
- Added restrained sparks and warm work lighting to active Recyclers, a powered generator flywheel, animated relay-cache signals and natural wildlife patrol pauses.
- Validated legacy and historical Generation 5 saves, gathering, building, UI, Recycler processing, storm-salvage events, world art and matched HIGH performance.

## v0.12.0 / EA-12.0 — Environment Assets, Nature, Icon Fidelity, HUD & Testing Overhaul (2026-10-07)

- Added a project-authored Blender world-asset pipeline for modular GLB models, LOD0/1/2 exports and verified collision-proxy metadata.
- Refined original inventory icon models and added authored, batched environment assets for trees, rocks, shoreline props and Breakwater.
- Improved rain and surface wetness presentation, HUD exposure readability, water/weather graphics controls and developer Testing Mode.
- Preserved historical world generators, existing save layouts, structures, inventory, stations and progression.
- Validation: 496 unit tests, production build, world-art 82/82, Testing Mode 12/12, gameplay/Recycler browser QA, Blender asset checks and matched v0.11.0 HIGH performance comparison.

## v0.11.0 / EA-11.0 — UI, Icons & Visual Identity Overhaul (2026-10-05)

- Added an original coastal-industrial UI design system across inventory, crafting, equipment, HUD, menus, settings, history and save management.
- Added 53 custom transparent item icons and a deterministic Blender render pipeline that produces optimized WebP runtime assets.
- Improved Czech and English item details and localized Tech Tree, station and island-map interfaces without changing game state or save format.
- Kept inventory and crafting panels usable at short viewport heights, with responsive scrolling, clear focus states and reduced-motion support.
- Validated with 481 unit tests, production TypeScript/Vite build and a 1280×720 browser smoke test for UI, icons, localization and console errors.

## v0.10.0 / EA-10.0 — World Revision 6: Visual & Survival Expansion (2026-10-05)

- Expanded the deterministic Generation 5 archipelago to 1664 m and introduced a marsh region without changing legacy generators or existing saved layouts.
- Refined forest canopies and understory, clustered biome-aware grass, rocks, alpine snow, wet shoreline, ocean swells, storm clouds, rain, lightning and atmospheric mountain layers.
- Added original landmark and POI detail to Breakwater, Tidal Survey Pier, Highland Relay and Stormwatch, with clearer silhouettes, interiors and exploration routes.
- Reduced repeated terrain sampling and unnecessary interaction, foliage and weather work; added targeted geometry, terrain, world-generation and browser QA coverage.
- Preserved the existing save schema and historical world layouts. Validation: 478 unit tests, production build and gameplay/world browser probes passed. On the matched M5/Metal HIGH view, uncapped performance remains about 14–16% below the v0.9.0 reference.

## v0.9.3 / EA-09.3 — Combat & Endgame Expansion (2026-10-02)

- Expanded combat progression with the Tidal Salvage Shotgun, Dockside Cleaver, Quarry Maul, armor tiers, trauma care, weapon condition, clearer hit feedback and coordinated scavenger threats.
- Added deterministic relay signals and repeatable storm salvage, powered Homestead alarms, structure raiding, passive deer, and a coastal Breakwater Cargo Wreck with guarded, location-specific rewards.
- Added persistent campfire cooking plus contextual English/Czech guidance for salvage caches, access cards and survival food.
- Preserved legacy world generations and existing save data while extending Generation 5 through deterministic additions and existing persistence systems.
- Validated with 304 unit tests, production build, browser gameplay/regression probes and same-device performance comparison against the archived v0.9.0 build.

## v0.9.2 / EA-09.2 — World Quality & Survival Progression (2026-10-01)

- Refined forests, grass cover, terrain blending, distant mountain silhouettes and moonlit readability without changing Generation 5 terrain heights or layout.
- Added persistent melee combat, a recoverable hunting bow, a research-gated salvage revolver, ammunition crafting and tool durability with workbench repair.
- Added craftable field clothing, alpine cold exposure, deterministic hostile scavengers and a dangerous relay salvage cache with access-card progression.
- Added persistent Homestead ownership, door authorization and an overview of owned structures while keeping historical save generations compatible.
- Validated through unit tests, browser gameplay probes, world-art QA and a same-device performance comparison.

## v0.9.1 / EA-09.1 — World Art & Stabilization (2026-09-16)

- Improved deterministic POI roads with a shared low-resolution terrain-cost grid, water/slope/elevation avoidance, conservative smoothing and terrain-following strips with original dirt/gravel detail and soft edges.
- Added temperature/moisture/elevation-aware palms and alpine conifers, dedicated procedural palm foliage and trunks, smoother vegetation cover and road/POI clearance in new generation-5 worlds.
- Broadened continuous dry-grass/arid and cold-grass/snow transition bands in terrain and the cached map; terrain heights, physics heightfields and seed-dependent spawn remain unchanged.
- Replaced regular horizon rings with seeded disconnected mountain groups, asymmetric ridges, varied peaks and three atmospheric depth layers totaling 1,344 triangles and three draw calls.
- Existing generation 1–4 saves keep their legacy generators. Existing v0.9.0 gen5 saves without worldRevision keep layout revision 1, including original resources, colliders, POIs and roads; new gen5 worlds explicitly save revision 2. No inventory, structures, stations, progression, research or Lost Packs are reset.
- Added deterministic road/climate/legacy-heightfield tests, real archived-v0.9.0 save QA and relative performance probes; repaired stale QA fixtures/selectors/timing and unified CI on Node 22.
- npm audit still reports two moderate development-only findings in Vitest/@vitest/mocker (GHSA-82fw-gwwq-j7x9). The advisory requires a major Vitest upgrade; dependencies were not changed with a force fix.

## v0.9.0 / EA-09.0 — World Overhaul Part I (2026-09-15)

- Added generation 5: a larger 1280-m deterministic island archipelago with irregular coasts, satellite islands, regional ridges and valleys, and a safe starter shelf.
- Added coherent temperate forest, grassland, arid, alpine, rocky-mountain and coastal regions with original procedural ground treatments and biome-aware vegetation.
- Added visible terrain-following roads between existing POIs and a cached topographic map with biome colors, hillshade, coordinate grid, pan/zoom, POIs, Recyclers, Lost Packs, player heading and waypoint markers.
- Expanded the procedural sky, storm palette, ocean response and three-layer distant mountain backdrop without external game assets.
- Added landing-transition fall damage through the existing player damage/death lifecycle, including safe teleport suppression, God Mode protection and F3 impact telemetry.
- New worlds use generation 5; existing generation 1–4 saves keep their historical terrain dimensions and layouts.

## v0.7.8 / EA-07.8 — Death, Respawn & Lost Pack (2026-09-14)

- Added a one-shot persistent death transaction and reusable `damagePlayer(amount, cause?)` API.
- Carried inventory now remains in an original procedural Lost Pack while crafting queues, world drops and station inventories stay untouched.
- Added collision-aware Sleeping Roll respawn with shore fallback and an exact Rock + Torch starter kit.
- Dead state and Lost Packs survive save/reload without duplication or pre-death inventory rollback.
- Added Lost Pack map markers and shared disposable-container cleanup for Lost Packs and salvage caches.
- Empty and over-limit Lost Packs cleanly remove saved state, Three.js objects, Rapier colliders and interaction targets.

## v0.7.7 / EA-07.7 — Building Grades & Hammer (2026-09-13)

- Added Wood, Stone and Metal building grades with 250 / 600 / 1000 durability and piece-specific upgrade costs.
- Added visually distinct, original procedural stone masonry and weathered metal panel construction while preserving per-piece material batching.
- Added the craftable Builder's Hammer, original inventory icon and procedural first-person held model with existing equip, sway, sprint and inspect behavior.
- Added a compact Hammer + RMB structure HUD/menu for atomic upgrades, proportional repairs, safe door-hinge rotation and one-second hold demolition.
- Added a reusable `damageStructure(id, amount)` lifecycle API for future combat, raids and decay.
- Added safe v0.7.6 structure migration to full-health Wood plus grade/current-health persistence and door regression coverage.

## v0.7.6 / EA-07.6 — Loot cache breakup & harvesting interaction fixes (2026-09-13)

- Added visible breakup and collapse for emptied salvage caches and removed consumed caches from saved worlds.
- Restored concise HP/durability readouts for harvestable trees and mineral nodes.
- Reserved E for pickups and world interactions while resource strikes remain on primary attack.
- Fixed instance-based resource hit wobble and stale loot interaction/physics cleanup.

## v0.7.5 / EA-07.5 — Expanded island, cleaner resource HUD & horizon pass (2026-09-13)

- Added generation 4 with a larger irregular coastline, separated ridge systems and seed-dependent starter shores while preserving older world generations.
- Improved procedural prop spacing, expanded vegetation/resource distribution and reduced decorative boulder density.
- Simplified resource target labels and added an original procedural distant-mountain horizon and cloud veil.
- Added persistent highlighting for F3 Fly Mode and God Mode.

## v0.7.4 / EA-07.4 — Seeded world variety, loot & developer tools (2026-09-13)

- Added generation 3 with deterministic seed-based starter spawn/clearing and fresh random seeds for blank New World creation. Existing generation 1/2 saves keep their old world layout.
- Added multiple seeded rain collectors plus sixteen scattered salvage crates with common, decent and rare lucky loot tables.
- Added distinct stone, metal ore, sulfur ore and high-quality metal ore deposits with random seed-driven distribution and original procedural mineral styling.
- Removed the oversized relay tower and the accidental-looking world-space trail ribbon; trails remain on the island map only.
- Replaced timer-based V-Sync OFF scheduling with a MessageChannel uncapped render submission loop.
- Added F3 Fly Mode, God Mode and Heal/Vitals development controls.
- Added an explicit Back button to save management and fixed History/Help overlays remaining visible after entering gameplay or Settings.

## v0.7.3 / EA-07.3 — Save controls, frame sync & gathering polish (2026-09-13)

- Fixed per-slot delete/overwrite confirmation overlays so their buttons receive pointer input; added an explicit close button.
- Added persistent V-Sync control. ON follows display-synchronized animation frames; OFF uncaps game-loop submissions within browser limits.
- Increased material-specific harvesting particle density and variation for wood, stone, metal, fiber and berries.
- Increased gatherable loose-wood and berry-bush spawns across procedural islands.
- Documented the rendering-stability foundation already merged to main: depth-based AO, substantially lower vegetation draw/triangle load and corrected Render Scale canvas sizing.

## v0.7.2 — Settings navigation & telemetry polish (2026-09-12)

- Fixed Settings escape/back navigation and restyled utility buttons so browser-default white controls cannot leak into the UI.
- Rebuilt F3 telemetry into modular Performance, Player, Camera and World panels.
- Added telemetry size, opacity and per-module visibility settings.
- Upgraded the compact FPS chip with frame time.
- Intentionally leaves world graphics unchanged for the next dedicated graphics pass.

## v0.7.1 / EA-07.1 — UI reliability & graphics controls

- Fixed individual save-slot deletion and immediate save-browser refresh.
- Rebuilt the pause menu into a larger, clearer in-game surface.
- Fixed FPS/tutorial ON/OFF toggles and persistence.
- Reverted unstable custom grass vertex fading and reduced default foliage density.
- Added foliage density, shadow quality/distance and post-processing/SSAO/bloom controls.

# Tideland changelog

## 0.7.0 — 2026-09-11

Classic menu, save-slot and interface settings overhaul.

- Restored the original left-aligned Tideland menu style, modernized with clearer state/meta information instead of the large dashboard-like v0.3 panel.
- Added five independent local save slots with seed, playtime, structure count and saved-time metadata.
- Added load/new/manage save flows with per-slot overwrite and deletion confirmation.
- Fixed deleted active saves being silently recreated by the 60-second autosave or main-menu transition.
- Added HUD scale, HUD opacity, crosshair size, FPS counter and tutorial-hint controls.
- Added world brightness/exposure control and kept all new interface preferences persistent per browser.

## 0.6.0 — 2026-09-11

Environment graphics overhaul.

- Expanded grass/dirt/rock/sand terrain blending with wet shoreline sand and stronger close-range detail.
- Added tree color variation, ferns, fallen twigs, dry meadow tufts and low-cost ground decals.
- Improved procedural rock relief and shoreline detail with seaweed, driftwood and pebbles.
- Reworked water with multi-scale wave normals, reflected sky tones, shallows and animated shoreline foam.
- Improved distance fog, shadows, layered clouds, moonlight sky detail and night stars.
- Added High/Ultra SSAO/contact shading, subtle bloom and color grading while keeping Low/Medium on the direct renderer path.

## 0.5.0 — 2026-09-11

Gathering and weak-spot overhaul.

- Added world-space tree hit marks, a red X weak spot and 50% bonus yield for accurate follow-up hits.
- Added stone/metal sparkle weak spots using the same skill-hit loop.
- Moved wood/stone/metal particles to the real impact point and increased material-specific burst readability.
- Increased visible tree/resource hit reaction, especially on weak-spot strikes.
- Extended final tree falls with a ground-rest phase plus procedural creak and crash audio.
- Added distinct harvesting sounds for rock, hatchet and pickaxe.
- Rebalanced harvestables around explicit per-tool resource gain on each hit.

## 0.4.0 — 2026-09-11

Movement, camera feel and first-person animation overhaul.

- Added tuned acceleration/deceleration, stronger reverse braking and restrained air control.
- Reduced sprint FOV kick to a subtle `0.85°`, with smooth crouch transitions, landing bob and light walking sway.
- Made mouse-look accumulation independent of render-frame batching while retaining burst protection.
- Added jump cooldown, survival-FPS crouch/sprint restrictions and remappable auto-run (`Caps Lock` by default).
- Added speed- and surface-aware footsteps for coast sand, grassland, forest, rocky terrain and timber structures.
- Rebuilt the procedural first-person rig with persistent hands and more physical rock, hatchet, pickaxe and torch presentation.
- Added item-specific swing arcs, equip/unequip transitions, mouse-driven tool sway, sprint pose, hit recoil and inspect (`X` by default).

## 0.3.0 — 2026-09-11

Game menu, settings and Czech localization update.

- Rebuilt the main menu as a full-screen game surface over the live island with a dark translucent panel and prominent Play action.
- Added `PLAY GAME → NEW GAME / CONTINUE / LOAD` and a safety confirmation before starting over an existing local world.
- Split settings into Gameplay, Controls, Graphics and Audio pages.
- Added functional keybind remapping and independent horizontal/vertical mouse sensitivity.
- Added world/viewmodel FOV, head bob, camera shake and lightweight motion blur controls.
- Added Low, Medium, High and Ultra graphics presets.
- Added independent Master, Music, Effects and Ambient volume controls.
- Added persistent EN/CZ language switching for the main menus, settings and common HUD labels/actions.

## 0.2.4 — 2026-09-11

Survival HUD overhaul.

- Reworked health, water and food into compact survival-game status panels with warning/critical states.
- Rebuilt the quick belt with a stronger selected slot, cleaner numbering and condition strips for tools.
- Made interaction prompts action-first and added gathering hit feedback at the reticle.
- Added damage/low-health screen feedback plus contextual Wet and Cold indicators.
- Added a live gameplay crafting queue with progress and remaining time.
- Resource gains now use icon-based pickup notifications instead of generic text-only messages.
- Unified HUD typography, panel opacity, spacing and responsive layout while leaving developer telemetry behind F3.

## 0.2.3 — 2026-09-11

World startup and harvesting polish.

- Split procedural island population into real loading phases with browser paint/yield points between expensive generation passes.
- Expanded the loading screen to show Engine, Terrain, World, Physics, Systems and GPU Warm-up phases with live task details.
- Uses async shader compilation when available, warms eight camera headings and waits for stable frame pacing before gameplay begins.
- Reuses the already-prepared default menu island for a fresh game with the same seed instead of rebuilding it immediately.
- Fixed depleted resource synchronization so destroyed resource visuals are actually removed.
- Trees now fall away from the player on the final hit, remain on the ground briefly, then sink and disappear.

## 0.2.2 — 2026-09-11

Input stability and loading warm-up patch.

- Added a real staged world-loading meter with named phases and percentages.
- Pre-compiles shaders and renders warm-up frames before gameplay/menu is revealed.
- Mouse-look events are coalesced once per display frame instead of changing the camera for every browser event.
- Caps accumulated mouse bursts after stalls to prevent sudden camera jumps.
- Normalizes pointer movement for high-DPI/Retina displays.
- Sensitivity now ranges from `0.05×` to `2.50×` with a lower base rotation scale.
- Resets FPS timing after warm-up so shader compilation no longer appears as sustained low startup FPS.

## 0.2.1 — 2026-09-11

Cross-device camera/settings patch.

- Preserved the current world FOV behaviour that is working correctly on the Windows reference build.
- Added held-item/viewmodel FOV, invert Y and optional head bob.
- Added render scale, dynamic shadows, crosshair opacity and compass controls.
- Added Reset Camera, Reset Settings and Reload Latest Build controls.
- Added version/build identification to F3 telemetry for PC/Mac comparison.
- Existing settings migrate to safe defaults for the new fields; world saves are untouched.

## 0.2.0 — 2026-09-11

Reconciliation update combining the useful local Codex work with the newer GitHub camera/movement and Pages fixes.

- Restored direct vertical FOV control (`60°–100°`) so the setting has the strong, immediate effect expected from the original build.
- Preserved the corrected yaw-based WASD movement fix.
- Completed station placement collision checks against resources, player structures, survival stations and landmarks.
- Stations clear grass under their footprint and the world has a 500-station safety limit.
- Improved landmark placement/spacing and safer debug teleporting to POIs.
- Smoother independent rain/fog/storm transitions and animated station fire.
- Added workbench-specific recipes and cleaner first-person handling of station kits.
- Added GitHub Pages auto-deployment, visible version/build information and an in-game History panel.
- Expanded survival browser QA for station placement and persistence.

## 0.1.0 — 2026-09-08

Initial early-access survival foundation: procedural island, gathering, crafting, building, stations, weather, local saves, map/waypoints, first-person viewmodel, diagnostics and QA tooling.
## v0.7.9 / EA-07.9 — Salvage Economy & Recycler (2026-09-14)

- Added Scrap, Wiring, Gears, Machine Parts and rare Tech Parts with original Tideland icons and tiered exploration loot.
- Added deterministic world Salvage Recyclers at the Coastal Utility Shack and Quarry Outpost.
- Recycler jobs use protected component inputs, protected Scrap/Metal outputs, atomic capacity checks and persistent remaining time.
- Existing v0.7.8 worlds receive three stable one-time salvage caches without changing previously generated loot.
- Added bounded world-station accounting and retained furnace, campfire, Lost Pack, Hammer and save compatibility.
- Scrap is reserved for the future v0.8.0 Tech Tree; no blueprint or research system is included yet.
## v0.8.0 / EA-08.0 — Tech Tree & Workbench Progression (2026-09-14)

- Added persistent Workbench research knowledge with atomic Scrap transactions, prerequisites and legacy v0.7.9 migration by highest existing Workbench.
- Added the original Tideland Tech Tree UI with readable locked, available and unlocked states plus Workbench tier requirements.
- Added recipe locks for improved tooling, Workbench II/III, Field Medicine, Advanced Fabrication and Workshop Lighting while preserving essential starter recipes.
- Tech knowledge survives save/reload, death and Lost Pack recovery while physical Workbench proximity remains required for advanced crafting.
