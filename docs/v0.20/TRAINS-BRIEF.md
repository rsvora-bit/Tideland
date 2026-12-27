# Trains: the owner's brief (Roman, 2026-12-25)

Status: approved, open. Items X21 to X25 of the plan. The pictures named in the brief did not arrive; only the text and the links did.
Links are for study of silhouettes and layout only: every model, name, text and sound here is Tideland's own.

References: rusthelp.com/browse/world/vehicles · corrosionhour.com/rust-train-rail-network-guide · rust.facepunch.com/news: above-ground-trains-update, freight-transit-line, trainyard-unloading, coupling-the-rails

1. **Types.** Underground workcart (small, metro), open workcart, covered workcart, heavy diesel locomotive. Wagons: flat, metal ore, sulfur ore, charcoal, fuel tank, loot (closed or open), service/end wagon. Each with its own silhouette, size, materials, power and use; shared parts for speed.
2. **View from the cab (very important).** Eye at the real place of the driver; rails, signals and tunnel mouths in sight; long nose and high cab of the heavy one respected; front glass clear (alpha, depthWrite, order, reflections); frames, seals, light dirt; fine drops in rain but always a clear view; no wall or model before the camera; natural look left and right.
3. **Instruments in the cab, no large HUD.** Digital display, speedometer, fuel, three steps ahead, three back, neutral, brake, engine and light lamps, warning of an obstacle, lever for power and brake, horn button, light switch. True values; speed apart from the chosen step; readable at night; levers and needles move. A small key hint may stay.
4. **Models in Blender.** Bogies with wheels and springs, wheels and bogies that turn, couplings, ladders, handles, railings, engine covers, grilles, exhaust, tanks, lights, doors, windows, seat, desk, worn paint, bolts, markings. PBR, LOD, simple collisions; checked from outside and from the seat.
5. **Coupling.** Joins at slow approach, released by hand at the coupling; mass and inertia; wagons change start, braking and climbing; the heavy one pulls more; points, signals, tunnels; the set, its order and contents saved; no doubles and no broken sets after loading.
6. **Freight.** Real contents, shown on the wagons; a small terminal joined to the road; loading and unloading; loot in the right wagons; safe adding and taking; no endless materials; a real use in single player.
7. **Sound and light.** Different engines for small and large; start, idle, power, braking; real railway horn; the present rail sound stays; changes with speed and load; echo in tunnels; headlights light the rails; head and tail lights by direction; outside sounds only with a verified licence.
8. **Development Island and map.** All types, a working passing track, terminal and wagons to try; the map shows rails, stations, portals and trains.
9. **Checks.** View by day, night and rain; glass; instruments; three steps both ways; braking empty and loaded; curves, points, tunnel; joining and releasing; save and load of the whole set; sounds listened to in the game. Pictures of cab, locomotives, wagons and stations. Targeted checks only; full QA at the end. Main and tags stay.

## What was really seen (2026-12-25)

Opened and looked at in the browser: 9 pictures from freight-transit-line, above-ground-trains-update and coupling-the-rails, and 10 from the corrosionhour guide. rusthelp shows only small icons (names read, consent window left alone); its text could not be fetched. trainyard-unloading was read as text only. No picture of a rail map was found: only a diagram of signal blocks. For study only, nothing is copied.

- **Cab:** one wide, low front window over a sloping desk; two round gauges, a small green text display, a row of push buttons, a red stop knob, a lever on the right; side windows with rounded rubber frames; the desk ends below the lower third of the view.
- **Small workcarts:** short cab at one end, half the length is an open deck with stakes; lamps in a row on the roof edge; hazard stripes on the front beam; two bogies with visible springs. The covered one carries a corrugated shed behind the cab. The metro one is lower.
- **Heavy one:** short nose, cab, long engine house with roof fans, walkway with railings on both sides, steps at the corners, long tank between the bogies.
- **Wagons:** one common underframe with buffers, coupling and end railings; high tub for ore and coal with the heap in sight, low tub for loot, tank with three domes held by two hoops, flat deck.
- **Coupling:** hinged middle bar with two ring pins between two round buffers.
- **Double portal:** two arches side by side under one boarded front, stepped stone wings into the slope, paved apron, one lamp.
- **Signals:** red, yellow and green on posts beside each track, by free blocks ahead.
