<div align="center">

# TIDELAND

**A world to survive. A shore to call home.**

Explore. Gather. Craft. Build. Survive.

An original first-person island survival sandbox, playable directly in your browser.

**Early Access · v0.20.0 — World & Survival Overhaul**

[**PLAY TIDELAND**](https://rsvora-bit.github.io/Tideland/) · [**PROJECT WEBSITE**](https://rsvora-bit.github.io/Tideland/project/) · [Version Archive](https://rsvora-bit.github.io/Tideland/versions/) · [Latest Release](https://github.com/rsvora-bit/Tideland/releases/tag/v0.20.0)

<br />

[![Sunrise over a bay with a fast boat at its landing](./docs/screenshots/v0.20/presentation/sunrise.webp)](./docs/screenshots/v0.20/presentation/originals/sunrise.webp)

<sub>Sunrise in v0.20.0. Taken in the game with Ultra graphics and the interface hidden.</sub>

</div>

---

## Stažení & spuštění přes Tideland Launcher

[**Tideland Launcher**](https://github.com/rsvora-bit/Tideland-Launcher) nainstaluje, aktualizuje a spustí stabilní i vývojovou verzi hry.

| Edice | Systém | Soubor |
| --- | --- | --- |
| **Windows `v0.5.2`** | Windows 10/11 (x64) | [`-setup.exe` nebo `.msi`](https://github.com/rsvora-bit/Tideland-Launcher/releases/tag/v0.5.2) |
| **macOS `v1.0`** | macOS 11 a novější (Apple Silicon i Intel) | `.dmg` se připravuje, objeví se na [stránce vydání](https://github.com/rsvora-bit/Tideland-Launcher/releases) |

1. Stáhni balíček pro svůj systém. Kontrolní součet je v souboru `.sha256` vedle něj.
2. Na Windows spusť instalátor. Na macOS otevři `.dmg` a přetáhni aplikaci do složky **Aplikace**.
3. Balíčky nemají komerční podpis. Na Windows se proto může ozvat SmartScreen, na macOS aplikaci povolíš v **Nastavení systému → Soukromí a zabezpečení**.
4. Projdi průvodce prvním spuštěním: podmínky použití, složka pro data a režim.
5. Nainstaluj `Main` (stabilní verze) nebo `Dev` (vývojová verze) a klikni na **Hrát**.

Launcher si `Main` i `Dev` sestavuje na tvém počítači, proto potřebuje [Git](https://git-scm.com/) (na macOS stačí `xcode-select --install`) a [Node.js 20+](https://nodejs.org/). `Dev` je dostupný v režimu **Vývojář**, který si zvolíš v průvodci. Bez instalace se dá hrát [přímo v prohlížeči](https://rsvora-bit.github.io/Tideland/).

<table>
  <tr>
    <td width="50%" align="center"><a href="https://raw.githubusercontent.com/rsvora-bit/Tideland-Launcher/main/docs/screenshots/home-ready.png"><img src="https://raw.githubusercontent.com/rsvora-bit/Tideland-Launcher/main/docs/screenshots/home-ready.png" alt="Hlavní obrazovka Tideland Launcheru" /></a><br /><sub><strong>Hlavní obrazovka</strong>: výběr kanálu a changelog</sub></td>
    <td width="50%" align="center"><a href="https://raw.githubusercontent.com/rsvora-bit/Tideland-Launcher/main/docs/screenshots/first-run-wizard.png"><img src="https://raw.githubusercontent.com/rsvora-bit/Tideland-Launcher/main/docs/screenshots/first-run-wizard.png" alt="Průvodce prvním spuštěním" /></a><br /><sub><strong>Průvodce prvním spuštěním</strong></sub></td>
  </tr>
  <tr>
    <td width="50%" align="center"><a href="https://raw.githubusercontent.com/rsvora-bit/Tideland-Launcher/main/docs/screenshots/versions-library.png"><img src="https://raw.githubusercontent.com/rsvora-bit/Tideland-Launcher/main/docs/screenshots/versions-library.png" alt="Knihovna verzí s GitHub Releases" /></a><br /><sub><strong>Knihovna verzí</strong>: větve, buildy a GitHub Releases</sub></td>
    <td width="50%" align="center"><a href="https://raw.githubusercontent.com/rsvora-bit/Tideland-Launcher/main/docs/screenshots/storage-view.png"><img src="https://raw.githubusercontent.com/rsvora-bit/Tideland-Launcher/main/docs/screenshots/storage-view.png" alt="Úložiště s porovnáním Slot Diff" /></a><br /><sub><strong>Úložiště</strong>: využití disku a porovnání buildů</sub></td>
  </tr>
</table>

---

## Discover Tideland

Tideland is a single-player survival sandbox set on a procedurally generated archipelago. Explore beaches, forests and mountain regions, gather resources, build a home and progress through crafting and research. Dynamic weather, a day/night cycle, wildlife and hostile scavengers make the island a place to survive rather than just a landscape to explore.

The game has its own coastal-industrial visual identity and runs on a custom TypeScript, Three.js and Rapier 3D stack. Rust is a design reference, not a source of copied game assets.

### Play & explore the project

| Destination | What's there |
| --- | --- |
| [**Play the latest version**](https://rsvora-bit.github.io/Tideland/) | Start playing in your browser. |
| [**Official project website**](https://rsvora-bit.github.io/Tideland/project/) | Roadmap, development history, release gallery and project information. |
| [**Player Experience — v0.19.0**](https://rsvora-bit.github.io/Tideland/versions/v0.19.0/) | Play the preserved release snapshot with isolated archive saves. |
| [**Living World — v0.18.0**](https://rsvora-bit.github.io/Tideland/versions/v0.18.0/) | The previous release, with its own saves. |
| [**Version archive**](https://rsvora-bit.github.io/Tideland/versions/) | Explore 19 preserved playable releases, from v0.7.7 to v0.19.0. |
| [**GitHub releases**](https://github.com/rsvora-bit/Tideland/releases) | Release notes and version history. |

## Latest release — v0.20

**World & Survival Overhaul.** [Release notes](./docs/releases/v0.20.0.md) · [GitHub Release](https://github.com/rsvora-bit/Tideland/releases/tag/v0.20.0).

New games get an island with roads, a railway, a metro and caves, and a deep sea around it with laboratories, boats and a submarine. Saved games keep their island. It can snow, first a few flakes and in the end a white land, and the benchmark has a grand test of 31 places with trains, the metro, a dive and a boat.

[![Golden sunset at the mouth of a river](./docs/screenshots/v0.20/presentation/sunset.webp)](./docs/screenshots/v0.20/presentation/originals/sunset.webp)

<table>
  <tr>
    <td width="50%" align="center"><a href="./docs/screenshots/v0.20/presentation/originals/storm.webp"><img src="./docs/screenshots/v0.20/presentation/storm.webp" alt="Lightning strikes an islet in a thunderstorm" /></a><br /><sub><strong>Thunderstorm</strong>: a real strike in a running storm</sub></td>
    <td width="50%" align="center"><a href="./docs/screenshots/v0.20/presentation/originals/overview.webp"><img src="./docs/screenshots/v0.20/presentation/overview.webp" alt="Island with railway, bridge, lake, river and metro entrance" /></a><br /><sub><strong>One island</strong>: railway, bridge, lake, river and the way down to the metro</sub></td>
  </tr>
  <tr>
    <td width="50%" align="center"><a href="./docs/screenshots/v0.20/presentation/originals/bridge.webp"><img src="./docs/screenshots/v0.20/presentation/bridge.webp" alt="Blue engine with wagons on a long concrete bridge" /></a><br /><sub><strong>Railway</strong>: real freight on bridges, through tunnels and stations</sub></td>
    <td width="50%" align="center"><a href="./docs/screenshots/v0.20/presentation/originals/cab.webp"><img src="./docs/screenshots/v0.20/presentation/cab.webp" alt="Tracks ahead seen from the cab of an engine" /></a><br /><sub><strong>In the cab</strong>: levers, gauges and points to set</sub></td>
  </tr>
  <tr>
    <td width="50%" align="center"><a href="./docs/screenshots/v0.20/presentation/originals/metro.webp"><img src="./docs/screenshots/v0.20/presentation/metro.webp" alt="Red freight wagons at an underground platform" /></a><br /><sub><strong>Metro</strong> below the island</sub></td>
    <td width="50%" align="center"><a href="./docs/screenshots/v0.20/presentation/originals/snowfall.webp"><img src="./docs/screenshots/v0.20/presentation/snowfall.webp" alt="Heavy snowfall round a radio mast on a white mountain" /></a><br /><sub><strong>Snowfall</strong> that gathers slowly and melts again</sub></td>
  </tr>
  <tr>
    <td width="50%" align="center"><a href="./docs/screenshots/v0.20/presentation/originals/laboratory.webp"><img src="./docs/screenshots/v0.20/presentation/laboratory.webp" alt="Underwater laboratory on its legs" /></a><br /><sub><strong>Laboratories</strong> on the bed of a deep sea</sub></td>
    <td width="50%" align="center"><a href="./docs/screenshots/v0.20/presentation/originals/moonpool.webp"><img src="./docs/screenshots/v0.20/presentation/moonpool.webp" alt="Pool with a railing inside the laboratory" /></a><br /><sub><strong>The way in</strong>: up through the pool</sub></td>
  </tr>
  <tr>
    <td width="50%" align="center"><a href="./docs/screenshots/v0.20/presentation/originals/research.webp"><img src="./docs/screenshots/v0.20/presentation/research.webp" alt="Research room with screens and specimen tanks" /></a><br /><sub><strong>Inside</strong>: research rooms, stores and quarters</sub></td>
    <td width="50%" align="center"><a href="./docs/screenshots/v0.20/presentation/originals/seabed.webp"><img src="./docs/screenshots/v0.20/presentation/seabed.webp" alt="Kelp and sea grass on sand" /></a><br /><sub><strong>Sea bed</strong> with kelp, grass and fish</sub></td>
  </tr>
  <tr>
    <td width="50%" align="center"><a href="./docs/screenshots/v0.20/presentation/originals/submarine.webp"><img src="./docs/screenshots/v0.20/presentation/submarine.webp" alt="Yellow one-seat submarine at the surface" /></a><br /><sub><strong>Submarine</strong> for one, with sonar</sub></td>
    <td width="50%" align="center"><a href="./docs/screenshots/v0.20/presentation/originals/fast-boat.webp"><img src="./docs/screenshots/v0.20/presentation/fast-boat.webp" alt="Fast boat near the coast" /></a><br /><sub><strong>Fast boat</strong>: quick and thirsty</sub></td>
  </tr>
  <tr>
    <td width="50%" align="center"><a href="./docs/screenshots/v0.20/presentation/originals/motor-boat.webp"><img src="./docs/screenshots/v0.20/presentation/motor-boat.webp" alt="White motor boat off a beach" /></a><br /><sub><strong>Motor boat</strong> for longer trips</sub></td>
    <td width="50%" align="center"><a href="./docs/screenshots/v0.20/presentation/originals/kayak.webp"><img src="./docs/screenshots/v0.20/presentation/kayak.webp" alt="Kayak in shallow water" /></a><br /><sub><strong>Kayak</strong>: a paddle is all it needs</sub></td>
  </tr>
</table>

Click a picture for its lossless original in 2560 × 1440. Camera, hour and commit: [metadata](./docs/screenshots/v0.20/presentation/metadata.json). What is done and what is open: [changelog](./CHANGELOG.md), [work packages](./docs/v0.20/BACKLOG.md).

## New in v0.19 — Player Experience

**A workbench you can read.** Every research and recipe as a picture, with the real dependencies, search and zoom. Crafting is one tab away. Left the older candidate of v0.19, right the release; same place and items.

| Before | v0.19.0 |
| --- | --- |
| [![Older research list](./docs/screenshots/v0.19/hotfix2/workbench-before.webp)](./docs/screenshots/v0.19/hotfix2/workbench-before.webp) | [![Drawn research tree of v0.19.0](./docs/screenshots/v0.19/hotfix2/workbench-after.webp)](./docs/screenshots/v0.19/hotfix2/workbench-after.webp) |

<table>
  <tr>
    <td width="50%" align="center"><img src="./docs/screenshots/v0.19/final/swimming.webp" alt="Swimming in v0.19.0" /><br /><sub><strong>Swimming and diving</strong> with waves, currents and air</sub></td>
    <td width="50%" align="center"><img src="./docs/screenshots/v0.19/hotfix2/getting-up-after.webp" alt="Getting up on the beach in v0.19.0" /><br /><sub><strong>Waking up ashore</strong>: both hands push against the sand</sub></td>
  </tr>
  <tr>
    <td width="50%" align="center"><img src="./docs/screenshots/v0.19/hotfix2/kitchen-after.webp" alt="Field kitchen in v0.19.0" /><br /><sub><strong>Field kitchen</strong>: goulash, stew, soup and meat, one after another</sub></td>
    <td width="50%" align="center"><img src="./docs/screenshots/v0.19/hotfix2/barrel-after.webp" alt="Blue barrel with hit points in v0.19.0" /><br /><sub><strong>Barrels and junk heaps</strong> by the roads, with real hit points</sub></td>
  </tr>
  <tr>
    <td width="50%" align="center"><img src="./docs/screenshots/v0.19/final/mark-metal.webp" alt="Weak spot on metal ore in v0.19.0" /><br /><sub><strong>Mining</strong>: ores wear away; a red cross marks the weak spot</sub></td>
    <td width="50%" align="center"><img src="./docs/screenshots/v0.19/final/outpost-warehouse.webp" alt="Collapsed warehouse in v0.19.0" /><br /><sub><strong>Seven abandoned places</strong> with loot and notes in new worlds</sub></td>
  </tr>
</table>

**Denser woods and a new map.** New worlds on both sides, same seed, position and direction. Left an older candidate of v0.19, right the last package; the land was generated anew, so single trees differ.

[![Forest: older v0.19 candidate left, last package right](./docs/screenshots/v0.19/package/forest.webp)](./docs/screenshots/v0.19/package/forest.webp)

[![Map: older v0.19 candidate left, last package right](./docs/screenshots/v0.19/package/map.webp)](./docs/screenshots/v0.19/package/map.webp)

## v0.18 against v0.19

The left side is v0.18.0, the right side v0.19.0. Unless noted, both open **the same save with the same camera, time and weather**. Pairs marked **matching subject** come from a new world and show a different place.

**Coast and sea by day.** Sand with ripples and shells, dune grass, layered clouds and snowy mountains on the horizon.

[![Coast and sea by day: v0.18.0 left, v0.19.0 right](./docs/screenshots/v0.19/compare/coast-day.webp)](./docs/screenshots/v0.19/compare/coast-day.webp)

**Forest, eye level.** Oak, birch and conifer with full crowns; grass, flowers and fallen wood under them.

[![Forest, eye level: v0.18.0 left, v0.19.0 right](./docs/screenshots/v0.19/compare/forest-1.webp)](./docs/screenshots/v0.19/compare/forest-1.webp)

**View from the snowy ridge.** Clean snow with a natural edge, a wooded lowland and a new horizon.

[![View from the snowy ridge: v0.18.0 left, v0.19.0 right](./docs/screenshots/v0.19/compare/mountain.webp)](./docs/screenshots/v0.19/compare/mountain.webp)

**Sunset on the coast.** The evening sky now colours the clouds, the sea and the land.

[![Sunset on the coast: v0.18.0 left, v0.19.0 right](./docs/screenshots/v0.19/compare/sunset-coast.webp)](./docs/screenshots/v0.19/compare/sunset-coast.webp)

**Rain in the forest.** Rain has depth, the ground gets wet and distance fades into the shower.

[![Rain in the forest: v0.18.0 left, v0.19.0 right](./docs/screenshots/v0.19/compare/rain-forest.webp)](./docs/screenshots/v0.19/compare/rain-forest.webp)

**Lit torch at night.** New arms and tools. The torch is lit with the right mouse button.

[![Lit torch at night: v0.18.0 left, v0.19.0 right](./docs/screenshots/v0.19/compare/held-torch.webp)](./docs/screenshots/v0.19/compare/held-torch.webp)

**Mining sulfur.** Each ore has its own shape and veins, gets smaller while mined and shows its weak spot with a red mark.

[![Mining sulfur: v0.18.0 left, v0.19.0 right](./docs/screenshots/v0.19/compare/mining-sulfur.webp)](./docs/screenshots/v0.19/compare/mining-sulfur.webp)

**Inventory and crafting.** A new inventory with the character, item details and crafting in one screen.

[![Inventory and crafting: v0.18.0 left, v0.19.0 right](./docs/screenshots/v0.19/compare/ui-inventory.webp)](./docs/screenshots/v0.19/compare/ui-inventory.webp)

**Main menu.** A new menu over a moving coast picture.

[![Main menu: v0.18.0 left, v0.19.0 right](./docs/screenshots/v0.19/compare/ui-menu.webp)](./docs/screenshots/v0.19/compare/ui-menu.webp)

**Breakwater Cargo Wreck.** **Matching subject, not the same place:** the wreck has its own model. New v0.19 worlds have a different land, so this is not the same spot.

[![Breakwater Cargo Wreck: v0.18.0 left, v0.19.0 right](./docs/screenshots/v0.19/compare/site-5-new-world.webp)](./docs/screenshots/v0.19/compare/site-5-new-world.webp)

**Weather and night.** Storms with lightning and late thunder, and birds with their own voices.

![Lightning at night in v0.19.0](./docs/screenshots/v0.19/final/storm-night.webp)

<details>
<summary><strong>More pairs</strong></summary>

**Wetland.** Reeds, wet ground and mixed trees.

[![Wetland: v0.18.0 left, v0.19.0 right](./docs/screenshots/v0.19/compare/marsh.webp)](./docs/screenshots/v0.19/compare/marsh.webp)

**South-west coast from 150 m.** Dunes, forest edges and depth in the haze.

[![South-west coast from 150 m: v0.18.0 left, v0.19.0 right](./docs/screenshots/v0.19/compare/air-south-west.webp)](./docs/screenshots/v0.19/compare/air-south-west.webp)

**Storm on the coast.** Darker sky, spray and streaks of rain.

[![Storm on the coast: v0.18.0 left, v0.19.0 right](./docs/screenshots/v0.19/compare/storm-coast.webp)](./docs/screenshots/v0.19/compare/storm-coast.webp)

**Metal ore.** Rust-coloured metal ore that sits in the ground.

[![Metal ore: v0.18.0 left, v0.19.0 right](./docs/screenshots/v0.19/compare/resource-metal.webp)](./docs/screenshots/v0.19/compare/resource-metal.webp)

**Workbench, furnace and campfire.** Workbench, furnace and campfire on new materials.

[![Workbench, furnace and campfire: v0.18.0 left, v0.19.0 right](./docs/screenshots/v0.19/compare/build-stations.webp)](./docs/screenshots/v0.19/compare/build-stations.webp)

**Island map.** A readable map with the real shape of the island.

[![Island map: v0.18.0 left, v0.19.0 right](./docs/screenshots/v0.19/compare/ui-map.webp)](./docs/screenshots/v0.19/compare/ui-map.webp)

**Stormwatch Station.** **Matching subject, not the same place:** the station in a new world.

[![Stormwatch Station: v0.18.0 left, v0.19.0 right](./docs/screenshots/v0.19/compare/site-4-new-world.webp)](./docs/screenshots/v0.19/compare/site-4-new-world.webp)

</details>

### Shader styles

Settings → Graphics offers three looks, apart from the quality presets: **Original** (default), **Cinematic Coast** and **Vibrant Survival**. They change at once and are remembered.

[![Forest at sunset in the three styles](./docs/screenshots/v0.19/styles/forest-sunset.webp)](./docs/screenshots/v0.19/styles/forest-sunset.webp)

[![Coast at sunset in the three styles](./docs/screenshots/v0.19/styles/coast-sunset.webp)](./docs/screenshots/v0.19/styles/coast-sunset.webp)

### More of v0.19

<table>
  <tr>
    <td width="50%"><img src="./docs/screenshots/v0.19/v0.19/forest-2.webp" alt="v0.19.0: forest in a new world" /></td>
    <td width="50%"><img src="./docs/screenshots/v0.19/v0.19/mountain.webp" alt="v0.19.0: view from the snowy ridge" /></td>
  </tr>
  <tr>
    <td width="50%"><img src="./docs/screenshots/v0.19/v0.19/marsh-edge.webp" alt="v0.19.0: wetland meets forest" /></td>
    <td width="50%"><img src="./docs/screenshots/v0.19/v0.19/coast-day.webp" alt="v0.19.0: coast by day" /></td>
  </tr>
</table>

[**Full gallery: 117 pairs and 19 style comparisons**](./docs/V0.19-GALLERY.md) · [Release notes](./docs/releases/v0.19.0.md)

## Game features

- **Explore:** seeded island worlds, distinct biomes, roads, landmarks and salvage locations.
- **Survive:** hunger, thirst, temperature, weather, hunting and combat.
- **Craft and progress:** tools, equipment, workbenches, recipes, research and resource processing.
- **Build:** construct shelters, manage storage, stations and base systems.
- **Keep your world:** local persistent save slots and compatibility with historical world layouts.
- **Customize:** graphics and input settings, English/Czech localization and developer testing tools.

## Previous release — Player Experience

**v0.19.0 / EA-19.0**

- A new look of the island: terrain, trees, plants, rocks, animals, buildings, tools and hands. New worlds have more varied land and denser woods.
- Swimming, waking up ashore, storms, bird and animal voices, renewal of plants and animals.
- A new interface with a real map, a drawn research tree, settings with search, and Czech and English everywhere.
- Loot by the roads, a field kitchen, throwing, and ores that wear away while you mine.
- Your saves from older versions work and keep their island.

Measured results and known limits, including what was not verified, are in the [release notes](./docs/releases/v0.19.0.md).

[Release](https://github.com/rsvora-bit/Tideland/releases/tag/v0.19.0) · [Release notes](./docs/releases/v0.19.0.md) · [Changelog](./CHANGELOG.md)

<details>
<summary><strong>Previous release — v0.18.0 Living World, with pictures</strong></summary>

<table>
  <tr>
    <td width="50%" align="center">
      <a href="./website/assets/screenshots/releases/v0.18.0_fc9b003e4cea_coast.jpg">
        <img src="./website/assets/screenshots/releases/v0.18.0_fc9b003e4cea_coast.jpg" alt="Tideland v0.18.0 Coast and Breakwater Cargo Wreck" />
      </a>
      <br />
      <sub><strong>Coastline &amp; Breakwater</strong> — shoreline vista overlooking open ocean</sub>
    </td>
    <td width="50%" align="center">
      <a href="./website/assets/screenshots/releases/v0.18.0_fc9b003e4cea_forest.jpg">
        <img src="./website/assets/screenshots/releases/v0.18.0_fc9b003e4cea_forest.jpg" alt="Tideland v0.18.0 Temperate Forest and Hunting Bow" />
      </a>
      <br />
      <sub><strong>Temperate Forest</strong> — woodland exploration with Island hunting bow</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <a href="./website/assets/screenshots/releases/v0.18.0_fc9b003e4cea_building-base.jpg">
        <img src="./website/assets/screenshots/releases/v0.18.0_fc9b003e4cea_building-base.jpg" alt="Tideland v0.18.0 Coastal Base and Building" />
      </a>
      <br />
      <sub><strong>Shelter &amp; Building</strong> — modular timber cabin, campfire and processor</sub>
    </td>
    <td width="50%" align="center">
      <a href="./website/assets/screenshots/releases/v0.18.0_fc9b003e4cea_weather.jpg">
        <img src="./website/assets/screenshots/releases/v0.18.0_fc9b003e4cea_weather.jpg" alt="Tideland v0.18.0 Storm Weather and Coastal Wetness" />
      </a>
      <br />
      <sub><strong>Weather &amp; Storms</strong> — coastal rain squall and Tidal Survey Pier</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <a href="./website/assets/screenshots/releases/v0.18.0_fc9b003e4cea_sunset.jpg">
        <img src="./website/assets/screenshots/releases/v0.18.0_fc9b003e4cea_sunset.jpg" alt="Tideland v0.18.0 Sunset over Open Ocean" />
      </a>
      <br />
      <sub><strong>Dusk Horizon</strong> — evening reflection across coastal waters</sub>
    </td>
    <td width="50%" align="center">
      <a href="./website/assets/screenshots/releases/v0.18.0_fc9b003e4cea_inventory-crafting.jpg">
        <img src="./website/assets/screenshots/releases/v0.18.0_fc9b003e4cea_inventory-crafting.jpg" alt="Tideland v0.18.0 Field Inventory and Crafting UI" />
      </a>
      <br />
      <sub><strong>Inventory &amp; Crafting</strong> — field equipment, quick belt and workbench recipes</sub>
    </td>
  </tr>
</table>

All 8 `v0.18.0` scenes (including Main Menu) and historical captures across previous releases are archived in the [**Project Website Gallery**](https://rsvora-bit.github.io/Tideland/project/#gallery).

[Read the v0.18.0 release](https://github.com/rsvora-bit/Tideland/releases/tag/v0.18.0) · [Release notes](./docs/releases/v0.18.0.md)

</details>

## Development roadmap

| Version | Focus | Status |
| --- | --- | --- |
| v0.18.0 | Living World | Released |
| v0.19.0 | Player Experience | Released |
| v0.20.0 | [World & Survival Overhaul](./docs/V0.20.0-WORLD-SURVIVAL-OVERHAUL-PLAN.md): building, survival, economy, living island, graphics | Released |
| v0.23+ | Multiplayer research and further refinement | Future, subject to validation |

The public game is built from `main`. The next version is developed on its own branch after this release; planned features are not part of the published game.

**Source version:** v0.20.0 / EA-20.0

## Run locally

Requirements: Node.js 22 and npm.

```bash
git clone https://github.com/rsvora-bit/Tideland.git
cd Tideland
npm ci
npm run dev
```

Open the URL printed by Vite. To play or measure the game as it is published, use `npm run build` and `npm run preview` instead (http://localhost:4173). Run the unit suite and production build with:

```bash
npm test
npm run build
```

Browser QA and specialized tooling are described in the development roadmap and tool documentation. Install dependencies on the target operating system rather than copying `node_modules`.

## Development collaboration

Tideland is owned and directed by Roman. AI tools assist with scoped implementation and review:

- **Claude Code** helps with Blender assets, first-person animation, materials and macOS QA.
- **Codex** helps with gameplay, physics, automated tests, CI and Windows RTX 5060 validation.
- **ChatGPT** supports planning, technical review and documentation. **Gemini** supplies independent research and design proposals.

Work is coordinated on one development branch for each version. Commit messages credit contributing agents with GitHub co-author trailers. Experimental prototypes remain opt-in until reviewed.

See [AGENTS.md](./AGENTS.md) for collaboration rules and the [v0.20 plan](./docs/V0.20.0-WORLD-SURVIVAL-OVERHAUL-PLAN.md) for what comes next.

## Technology

| Area | Technology |
| --- | --- |
| Language and build | TypeScript, Vite |
| 3D rendering | Three.js, WebGL |
| Physics | Rapier 3D |
| Automated testing | Vitest, Playwright |
| CI & hosting | GitHub Actions, GitHub Pages |

## Documentation

- [Development roadmap](./docs/ROADMAP-WEB.md)
- [Game overview](./docs/GAME-OVERVIEW.md), [graphics guide](./docs/GRAPHICS-GUIDE.md) and [console commands](./docs/CONSOLE-COMMANDS.md)
- [v0.18 → v0.19 gallery](./docs/V0.19-GALLERY.md)
- [Changelog](./CHANGELOG.md) and [release documentation index](./docs/releases/README.md)
- [Design direction](./docs/DESIGN-RENAISSANCE.md)
- [Project website setup](./docs/WEBSITE.md)
- [Release and archive policy](./docs/RELEASE-AND-RENAME.md)
- [Development progress](./RESUME-CHECKPOINT.md) · [Historical checkpoint archive](./docs/archive/RESUME-CHECKPOINT-through-f00dc91.md)
- [Historical camera polish report](./docs/archive/POLISH-STATUS-through-f00dc91.md)

---

<div align="center">

**Tideland is an early-access project.** The roadmap may evolve as gameplay, compatibility and performance are validated.

[Play](https://rsvora-bit.github.io/Tideland/) · [Project website](https://rsvora-bit.github.io/Tideland/project/) · [Report an issue](https://github.com/rsvora-bit/Tideland/issues)

</div>
