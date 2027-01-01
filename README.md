<div align="center">

# TIDELAND

**A world to survive. A shore to call home.**

Explore. Gather. Craft. Build. Survive.

An original first-person island survival sandbox built with TypeScript, Three.js and Rapier 3D — playable directly in the browser.

**Release · v0.21.0 — Survival 2**

[**PLAY TIDELAND**](https://rsvora-bit.github.io/Tideland/) · [**PROJECT WEBSITE**](https://rsvora-bit.github.io/Tideland/project/) · [**VERSION ARCHIVE**](https://rsvora-bit.github.io/Tideland/versions/) · [**TIDELAND LAUNCHER**](https://github.com/rsvora-bit/Tideland-Launcher) · [**WINDOWS PLAYTEST GUIDE**](./docs/v0.21/WINDOWS-PLAYTEST.md)

<br />

[![Large Oil Rig silhouetted against snowy coastal peaks in v0.21.0](./docs/media/v0.21/large-rig-ext.webp)](./docs/media/v0.21/large-rig-ext.webp)

<sub>Large Oil Rig in <code>v0.21.0 — Survival 2</code> (seed <code>731942</code>, High quality, 1280×720).</sub>

</div>

---

## Stažení & spuštění přes Tideland Launcher

[**Tideland Launcher**](https://github.com/rsvora-bit/Tideland-Launcher) nainstaluje, aktualizuje a spustí stabilní i vývojovou verzi hry.

| Edice | Systém | Stažení |
| --- | --- | --- |
| **Windows v0.8.0** | Windows 10/11 (x64) | [Stáhnout EXE](https://github.com/rsvora-bit/Tideland-Launcher/releases/download/v0.8.0/Tideland.Launcher_0.8.0_x64-setup.exe) |
| **macOS v0.8.0** | macOS 11 a novější (Apple Silicon i Intel) | [Stáhnout DMG](https://github.com/rsvora-bit/Tideland-Launcher/releases/download/v0.8.0/Tideland.Launcher_0.8.0_universal.dmg) |

1. Stáhni instalátor pro svůj systém. Další soubory ve vydání slouží aktualizacím a kontrole integrity.
2. Na Windows spusť EXE. Na macOS otevři DMG a přetáhni aplikaci do složky **Aplikace**.
3. Na Windows se může ozvat SmartScreen. Na macOS může být potřeba aplikaci povolit v **Nastavení systému → Soukromí a zabezpečení**.
4. Projdi průvodce prvním spuštěním. Stabilní vydání hry s dostupným ZIP můžeš stáhnout přímo v launcheru.
5. Vyber nainstalovanou verzi a klikni na **Hrát**.

Pro sestavování větví `Main` a `Dev` potřebuješ [Git](https://git-scm.com/) (na macOS `xcode-select --install`) a [Node.js 20+](https://nodejs.org/). Vývojové větve jsou dostupné v režimu **Vývojář**. Bez instalace se dá hrát [přímo v prohlížeči](https://rsvora-bit.github.io/Tideland/).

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

- **Explore:** Procedurally generated seeded archipelago (`1664 × 1664 m` playable terrain on world generation 5) with coastal shores, temperate woods, wetlands, alpine peaks, abandoned outposts, caves, railways, underground metro stations, deep ocean reefs, underwater laboratories and offshore oil rigs.
- **Survive:** Manage hunger, thirst, hypothermia/wetness, snowfall and storm hazards, wildlife encounters and tactical armed scavengers with ballistics, projectiles, cover and suppression mechanics.
- **Craft, research & power:** Progressive workbench tiers, visual technology tree, base building with structural integrity/grades, generators, wind/solar power, switches, batteries, turrets and traps.
- **Travel:** Drive freight trains round the island loop, ride bicycles along coastal roads, paddle kayaks or operate motor boats, fast boats and a one-seat submarine down into submerged laboratories.
- **Local persistence:** Browser `localStorage` save slots with historical world-revision compatibility and JSON export/import.

---

## Tideland Launcher

[**Tideland Launcher (`rsvora-bit/Tideland-Launcher`)**](https://github.com/rsvora-bit/Tideland-Launcher) is a companion desktop utility built with **Tauri 2 (Rust backend) + React + TypeScript + Vite**. Rather than embedding the game inside a restricted WebView, it manages builds locally, starts a parallel `axum` static HTTP server on `127.0.0.1` (`ETag` + `no-cache`), and launches Google Chrome (or Microsoft Edge) in borderless `--app=http://127.0.0.1:<port>/` mode so WebGL2 and Pointer Lock behave natively.

<table>
  <tr>
    <td width="33%" align="center">
      <a href="./docs/media/launcher/home.webp"><img src="./docs/media/launcher/home.webp" alt="Tideland Launcher home view with channel switcher and Changelog 2.0" /></a><br />
      <sub><strong>Home &amp; Changelog 2.0</strong> — one-click slot switching and structured changes</sub>
    </td>
    <td width="33%" align="center">
      <a href="./docs/media/launcher/versions.webp"><img src="./docs/media/launcher/versions.webp" alt="Tideland Launcher branch and version library view" /></a><br />
      <sub><strong>Branches &amp; Versions</strong> — isolated <code>git-cache</code> builds, CI badges &amp; pinning</sub>
    </td>
    <td width="33%" align="center">
      <a href="./docs/media/launcher/backups.webp"><img src="./docs/media/launcher/backups.webp" alt="Tideland Launcher JSON save backups view" /></a><br />
      <sub><strong>Save Backups</strong> — safe <code>.json</code> export/import and v0.20 console snippet helper</sub>
    </td>
  </tr>
</table>

### Launcher availability and features

The latest published launcher is [v0.8.0](https://github.com/rsvora-bit/Tideland-Launcher/releases/tag/v0.8.0). Download [Windows EXE](https://github.com/rsvora-bit/Tideland-Launcher/releases/download/v0.8.0/Tideland.Launcher_0.8.0_x64-setup.exe) or [universal macOS DMG](https://github.com/rsvora-bit/Tideland-Launcher/releases/download/v0.8.0/Tideland.Launcher_0.8.0_universal.dmg). Additional release assets support signed updates and integrity checks.

- The launcher manages isolated local builds of `main` and `dev/*`, version slots, pinning and save backups.
- It imports local ZIP archives and lists GitHub Releases. Published game ZIP assets can be installed from releases when available.
- Developer builds require Git and Node.js. The browser runs the game locally on loopback.
- The [launcher repository](https://github.com/rsvora-bit/Tideland-Launcher) documents platform-specific installation and the current development status.

---

## New in `v0.22.0` (in development)

Pictures of the development branch in **Ultra** quality with the **Ultra** shader style, seed `731942`, 1920 × 1080. These features are not in the published release yet; most of them appear in newly created worlds only.

<table>
  <tr>
    <td width="50%" align="center">
      <a href="./docs/media/v0.22/harbor-ship.webp"><img src="./docs/media/v0.22/harbor-ship.webp" alt="Freighter docked at the pier of the Harbor" /></a><br />
      <sub><strong>Harbor and cargo ship:</strong> the freighter docks for 25 minutes; its lane is a dashed line on the map.</sub>
    </td>
    <td width="50%" align="center">
      <a href="./docs/media/v0.22/ship-sunset.webp"><img src="./docs/media/v0.22/ship-sunset.webp" alt="Freighter at sunset" /></a><br />
      <sub><strong>Ship at sunset:</strong> seven crates, eight guards and a safe on the bridge.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <a href="./docs/media/v0.22/harbor-containers.webp"><img src="./docs/media/v0.22/harbor-containers.webp" alt="Open containers in the Harbor yard" /></a><br />
      <sub><strong>Container yard:</strong> the doors open, shut and block the way.</sub>
    </td>
    <td width="50%" align="center">
      <a href="./docs/media/v0.22/outpost-gate.webp"><img src="./docs/media/v0.22/outpost-gate.webp" alt="Gate of the Outpost" /></a><br />
      <sub><strong>Outpost:</strong> a safe zone with traders, errands and a recycler.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <a href="./docs/media/v0.22/metro-harbor.webp"><img src="./docs/media/v0.22/metro-harbor.webp" alt="Deep metro station Harbor with a yellow metro train" /></a><br />
      <sub><strong>Deep metro:</strong> a closed line of 5.9 km with nine stations below the whole map and the sea bed.</sub>
    </td>
    <td width="50%" align="center">
      <a href="./docs/media/v0.22/metro-island.webp"><img src="./docs/media/v0.22/metro-island.webp" alt="Deep metro station Mist Island" /></a><br />
      <sub><strong>Station Mist Island:</strong> every station has its own tiles, signs and trains you can drive.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <a href="./docs/media/v0.22/island-station.webp"><img src="./docs/media/v0.22/island-station.webp" alt="House of the metro station and a camp on a small island" /></a><br />
      <sub><strong>Small islands:</strong> a station and a camp of its own on each island.</sub>
    </td>
    <td width="50%" align="center">
      <a href="./docs/media/v0.22/horses.webp"><img src="./docs/media/v0.22/horses.webp" alt="Wild horses grazing on a meadow" /></a><br />
      <sub><strong>Horses:</strong> wild herds you can tame and ride.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <a href="./docs/media/v0.22/forest-fire.webp"><img src="./docs/media/v0.22/forest-fire.webp" alt="Forest fire" /></a><br />
      <sub><strong>Forest fires:</strong> lightning sets trees alight, rain puts the fire out.</sub>
    </td>
    <td width="50%" align="center">
      <a href="./docs/media/v0.22/map-ship-route.webp"><img src="./docs/media/v0.22/map-ship-route.webp" alt="Map with the dashed route of the freighter" /></a><br />
      <sub><strong>Map:</strong> the route of the ship, the deep metro and all new places.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <a href="./docs/media/v0.22/balloon.webp"><img src="./docs/media/v0.22/balloon.webp" alt="Hot-air balloon above the coast" /></a><br />
      <sub><strong>Hot-air balloon:</strong> build one and let the wind carry you over the island.</sub>
    </td>
    <td width="50%" align="center">
      <a href="./docs/media/v0.22/polar-bear.webp"><img src="./docs/media/v0.22/polar-bear.webp" alt="Polar bear on a snow field" /></a><br />
      <sub><strong>Polar bear:</strong> the heaviest animal of the snow fields.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <a href="./docs/media/v0.22/crocodile.webp"><img src="./docs/media/v0.22/crocodile.webp" alt="Crocodile on the shore" /></a><br />
      <sub><strong>Saltmarsh crocodile:</strong> basks on the bank and swims after its prey.</sub>
    </td>
    <td width="50%" align="center">
      <a href="./docs/media/v0.22/fox.webp"><img src="./docs/media/v0.22/fox.webp" alt="Island fox leaping through flowers" /></a><br />
      <sub><strong>Island fox:</strong> every land animal has a new coat and gait.</sub>
    </td>
  </tr>
</table>

---

## Visual evolution: `v0.15.0` → `v0.22.0`

Every version since `v0.15.0`, none left out. Each was built from its own tag and photographed on the same day and computer: **Ultra** preset, 1920 × 1080, seed `731942`, 10:30, clear sky.

- `v0.15.0`–`v0.18.0` share one island (world revision 6). `v0.19.0` brought a new island, so forest, coast, meadow and mountain show the matching view there, not the same spot.
- Shader styles exist since `v0.19.0`; from there on the pictures use the style **Ultra**. Older versions have one look only.
- `v0.22.0` is the development branch, not a release.

### Landscape

<table>
  <tr>
    <th width="10%">Version</th>
    <th width="22.5%">Forest</th>
    <th width="22.5%">Coast</th>
    <th width="22.5%">Meadow</th>
    <th width="22.5%">Mountain ridge</th>
  </tr>
  <tr>
    <td align="center"><strong><code>v0.15.0</code></strong><br /><sub>rev 6</sub></td>
    <td><a href="./docs/media/versions/v0.15.0/forest.webp"><img src="./docs/media/versions/v0.15.0/forest.webp" alt="v0.15.0 forest" /></a></td>
    <td><a href="./docs/media/versions/v0.15.0/coast.webp"><img src="./docs/media/versions/v0.15.0/coast.webp" alt="v0.15.0 coast" /></a></td>
    <td><a href="./docs/media/versions/v0.15.0/meadow.webp"><img src="./docs/media/versions/v0.15.0/meadow.webp" alt="v0.15.0 meadow" /></a></td>
    <td><a href="./docs/media/versions/v0.15.0/mountain.webp"><img src="./docs/media/versions/v0.15.0/mountain.webp" alt="v0.15.0 mountain ridge" /></a></td>
  </tr>
  <tr>
    <td align="center"><strong><code>v0.16.0</code></strong><br /><sub>rev 6</sub></td>
    <td><a href="./docs/media/versions/v0.16.0/forest.webp"><img src="./docs/media/versions/v0.16.0/forest.webp" alt="v0.16.0 forest" /></a></td>
    <td><a href="./docs/media/versions/v0.16.0/coast.webp"><img src="./docs/media/versions/v0.16.0/coast.webp" alt="v0.16.0 coast" /></a></td>
    <td><a href="./docs/media/versions/v0.16.0/meadow.webp"><img src="./docs/media/versions/v0.16.0/meadow.webp" alt="v0.16.0 meadow" /></a></td>
    <td><a href="./docs/media/versions/v0.16.0/mountain.webp"><img src="./docs/media/versions/v0.16.0/mountain.webp" alt="v0.16.0 mountain ridge" /></a></td>
  </tr>
  <tr>
    <td align="center"><strong><code>v0.17.0</code></strong><br /><sub>rev 6</sub></td>
    <td><a href="./docs/media/versions/v0.17.0/forest.webp"><img src="./docs/media/versions/v0.17.0/forest.webp" alt="v0.17.0 forest" /></a></td>
    <td><a href="./docs/media/versions/v0.17.0/coast.webp"><img src="./docs/media/versions/v0.17.0/coast.webp" alt="v0.17.0 coast" /></a></td>
    <td><a href="./docs/media/versions/v0.17.0/meadow.webp"><img src="./docs/media/versions/v0.17.0/meadow.webp" alt="v0.17.0 meadow" /></a></td>
    <td><a href="./docs/media/versions/v0.17.0/mountain.webp"><img src="./docs/media/versions/v0.17.0/mountain.webp" alt="v0.17.0 mountain ridge" /></a></td>
  </tr>
  <tr>
    <td align="center"><strong><code>v0.18.0</code></strong><br /><sub>rev 6</sub></td>
    <td><a href="./docs/media/versions/v0.18.0/forest.webp"><img src="./docs/media/versions/v0.18.0/forest.webp" alt="v0.18.0 forest" /></a></td>
    <td><a href="./docs/media/versions/v0.18.0/coast.webp"><img src="./docs/media/versions/v0.18.0/coast.webp" alt="v0.18.0 coast" /></a></td>
    <td><a href="./docs/media/versions/v0.18.0/meadow.webp"><img src="./docs/media/versions/v0.18.0/meadow.webp" alt="v0.18.0 meadow" /></a></td>
    <td><a href="./docs/media/versions/v0.18.0/mountain.webp"><img src="./docs/media/versions/v0.18.0/mountain.webp" alt="v0.18.0 mountain ridge" /></a></td>
  </tr>
  <tr>
    <td align="center"><strong><code>v0.19.0</code></strong><br /><sub>rev 9</sub></td>
    <td><a href="./docs/media/versions/v0.19.0/forest.webp"><img src="./docs/media/versions/v0.19.0/forest.webp" alt="v0.19.0 forest" /></a></td>
    <td><a href="./docs/media/versions/v0.19.0/coast.webp"><img src="./docs/media/versions/v0.19.0/coast.webp" alt="v0.19.0 coast" /></a></td>
    <td><a href="./docs/media/versions/v0.19.0/meadow.webp"><img src="./docs/media/versions/v0.19.0/meadow.webp" alt="v0.19.0 meadow" /></a></td>
    <td><a href="./docs/media/versions/v0.19.0/mountain.webp"><img src="./docs/media/versions/v0.19.0/mountain.webp" alt="v0.19.0 mountain ridge" /></a></td>
  </tr>
  <tr>
    <td align="center"><strong><code>v0.20.0</code></strong><br /><sub>rev 13</sub></td>
    <td><a href="./docs/media/versions/v0.20.0/forest.webp"><img src="./docs/media/versions/v0.20.0/forest.webp" alt="v0.20.0 forest" /></a></td>
    <td><a href="./docs/media/versions/v0.20.0/coast.webp"><img src="./docs/media/versions/v0.20.0/coast.webp" alt="v0.20.0 coast" /></a></td>
    <td><a href="./docs/media/versions/v0.20.0/meadow.webp"><img src="./docs/media/versions/v0.20.0/meadow.webp" alt="v0.20.0 meadow" /></a></td>
    <td><a href="./docs/media/versions/v0.20.0/mountain.webp"><img src="./docs/media/versions/v0.20.0/mountain.webp" alt="v0.20.0 mountain ridge" /></a></td>
  </tr>
  <tr>
    <td align="center"><strong><code>v0.21.0</code></strong><br /><sub>rev 14</sub></td>
    <td><a href="./docs/media/versions/v0.21.0/forest.webp"><img src="./docs/media/versions/v0.21.0/forest.webp" alt="v0.21.0 forest" /></a></td>
    <td><a href="./docs/media/versions/v0.21.0/coast.webp"><img src="./docs/media/versions/v0.21.0/coast.webp" alt="v0.21.0 coast" /></a></td>
    <td><a href="./docs/media/versions/v0.21.0/meadow.webp"><img src="./docs/media/versions/v0.21.0/meadow.webp" alt="v0.21.0 meadow" /></a></td>
    <td><a href="./docs/media/versions/v0.21.0/mountain.webp"><img src="./docs/media/versions/v0.21.0/mountain.webp" alt="v0.21.0 mountain ridge" /></a></td>
  </tr>
  <tr>
    <td align="center"><strong><code>v0.22.0</code></strong><br /><sub>rev 16<br />in development</sub></td>
    <td><a href="./docs/media/versions/v0.22.0/forest.webp"><img src="./docs/media/versions/v0.22.0/forest.webp" alt="v0.22.0 forest" /></a></td>
    <td><a href="./docs/media/versions/v0.22.0/coast.webp"><img src="./docs/media/versions/v0.22.0/coast.webp" alt="v0.22.0 coast" /></a></td>
    <td><a href="./docs/media/versions/v0.22.0/meadow.webp"><img src="./docs/media/versions/v0.22.0/meadow.webp" alt="v0.22.0 meadow" /></a></td>
    <td><a href="./docs/media/versions/v0.22.0/mountain.webp"><img src="./docs/media/versions/v0.22.0/mountain.webp" alt="v0.22.0 mountain ridge" /></a></td>
  </tr>
</table>

<details>
<summary><strong>Menu, first view and inventory of all eight versions</strong></summary>

<table>
  <tr>
    <th width="10%">Version</th>
    <th width="30.0%">Main menu</th>
    <th width="30.0%">First view</th>
    <th width="30.0%">Inventory</th>
  </tr>
  <tr>
    <td align="center"><strong><code>v0.15.0</code></strong><br /><sub>rev 6</sub></td>
    <td><a href="./docs/media/versions/v0.15.0/menu.webp"><img src="./docs/media/versions/v0.15.0/menu.webp" alt="v0.15.0 main menu" /></a></td>
    <td><a href="./docs/media/versions/v0.15.0/spawn.webp"><img src="./docs/media/versions/v0.15.0/spawn.webp" alt="v0.15.0 first view" /></a></td>
    <td><a href="./docs/media/versions/v0.15.0/inventory.webp"><img src="./docs/media/versions/v0.15.0/inventory.webp" alt="v0.15.0 inventory" /></a></td>
  </tr>
  <tr>
    <td align="center"><strong><code>v0.16.0</code></strong><br /><sub>rev 6</sub></td>
    <td><a href="./docs/media/versions/v0.16.0/menu.webp"><img src="./docs/media/versions/v0.16.0/menu.webp" alt="v0.16.0 main menu" /></a></td>
    <td><a href="./docs/media/versions/v0.16.0/spawn.webp"><img src="./docs/media/versions/v0.16.0/spawn.webp" alt="v0.16.0 first view" /></a></td>
    <td><a href="./docs/media/versions/v0.16.0/inventory.webp"><img src="./docs/media/versions/v0.16.0/inventory.webp" alt="v0.16.0 inventory" /></a></td>
  </tr>
  <tr>
    <td align="center"><strong><code>v0.17.0</code></strong><br /><sub>rev 6</sub></td>
    <td><a href="./docs/media/versions/v0.17.0/menu.webp"><img src="./docs/media/versions/v0.17.0/menu.webp" alt="v0.17.0 main menu" /></a></td>
    <td><a href="./docs/media/versions/v0.17.0/spawn.webp"><img src="./docs/media/versions/v0.17.0/spawn.webp" alt="v0.17.0 first view" /></a></td>
    <td><a href="./docs/media/versions/v0.17.0/inventory.webp"><img src="./docs/media/versions/v0.17.0/inventory.webp" alt="v0.17.0 inventory" /></a></td>
  </tr>
  <tr>
    <td align="center"><strong><code>v0.18.0</code></strong><br /><sub>rev 6</sub></td>
    <td><a href="./docs/media/versions/v0.18.0/menu.webp"><img src="./docs/media/versions/v0.18.0/menu.webp" alt="v0.18.0 main menu" /></a></td>
    <td><a href="./docs/media/versions/v0.18.0/spawn.webp"><img src="./docs/media/versions/v0.18.0/spawn.webp" alt="v0.18.0 first view" /></a></td>
    <td><a href="./docs/media/versions/v0.18.0/inventory.webp"><img src="./docs/media/versions/v0.18.0/inventory.webp" alt="v0.18.0 inventory" /></a></td>
  </tr>
  <tr>
    <td align="center"><strong><code>v0.19.0</code></strong><br /><sub>rev 9</sub></td>
    <td><a href="./docs/media/versions/v0.19.0/menu.webp"><img src="./docs/media/versions/v0.19.0/menu.webp" alt="v0.19.0 main menu" /></a></td>
    <td><a href="./docs/media/versions/v0.19.0/spawn.webp"><img src="./docs/media/versions/v0.19.0/spawn.webp" alt="v0.19.0 first view" /></a></td>
    <td><a href="./docs/media/versions/v0.19.0/inventory.webp"><img src="./docs/media/versions/v0.19.0/inventory.webp" alt="v0.19.0 inventory" /></a></td>
  </tr>
  <tr>
    <td align="center"><strong><code>v0.20.0</code></strong><br /><sub>rev 13</sub></td>
    <td><a href="./docs/media/versions/v0.20.0/menu.webp"><img src="./docs/media/versions/v0.20.0/menu.webp" alt="v0.20.0 main menu" /></a></td>
    <td><a href="./docs/media/versions/v0.20.0/spawn.webp"><img src="./docs/media/versions/v0.20.0/spawn.webp" alt="v0.20.0 first view" /></a></td>
    <td><a href="./docs/media/versions/v0.20.0/inventory.webp"><img src="./docs/media/versions/v0.20.0/inventory.webp" alt="v0.20.0 inventory" /></a></td>
  </tr>
  <tr>
    <td align="center"><strong><code>v0.21.0</code></strong><br /><sub>rev 14</sub></td>
    <td><a href="./docs/media/versions/v0.21.0/menu.webp"><img src="./docs/media/versions/v0.21.0/menu.webp" alt="v0.21.0 main menu" /></a></td>
    <td><a href="./docs/media/versions/v0.21.0/spawn.webp"><img src="./docs/media/versions/v0.21.0/spawn.webp" alt="v0.21.0 first view" /></a></td>
    <td><a href="./docs/media/versions/v0.21.0/inventory.webp"><img src="./docs/media/versions/v0.21.0/inventory.webp" alt="v0.21.0 inventory" /></a></td>
  </tr>
  <tr>
    <td align="center"><strong><code>v0.22.0</code></strong><br /><sub>rev 16<br />in development</sub></td>
    <td><a href="./docs/media/versions/v0.22.0/menu.webp"><img src="./docs/media/versions/v0.22.0/menu.webp" alt="v0.22.0 main menu" /></a></td>
    <td><a href="./docs/media/versions/v0.22.0/spawn.webp"><img src="./docs/media/versions/v0.22.0/spawn.webp" alt="v0.22.0 first view" /></a></td>
    <td><a href="./docs/media/versions/v0.22.0/inventory.webp"><img src="./docs/media/versions/v0.22.0/inventory.webp" alt="v0.22.0 inventory" /></a></td>
  </tr>
</table>

</details>

---

## What's new in `v0.21.0` (Before / After vs. `v0.20.0`)

Same island seed (`731942`) and matched camera coordinates on both builds:

<table>
  <tr>
    <th width="50%"><code>v0.20.0</code> (Before)</th>
    <th width="50%"><code>v0.21.0</code> (After)</th>
  </tr>
  <tr>
    <td align="center"><a href="./docs/media/compare/v0.20-map.webp"><img src="./docs/media/compare/v0.20-map.webp" alt="v0.20.0 surface map" /></a></td>
    <td align="center"><a href="./docs/media/compare/v0.21-map.webp"><img src="./docs/media/compare/v0.21-map.webp" alt="v0.21.0 surface map" /></a></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><sub><strong>Living Map (<code>M</code>):</strong> adds oil rig marker (<code>A12</code>), <em>Labs and oil rig</em> layer, and dynamic <em>Clouds and waves</em> overlay.</sub></td>
  </tr>
  <tr>
    <td align="center"><a href="./docs/media/compare/v0.20-metro.webp"><img src="./docs/media/compare/v0.20-metro.webp" alt="v0.20.0 underground metro station" /></a></td>
    <td align="center"><a href="./docs/media/compare/v0.21-metro.webp"><img src="./docs/media/compare/v0.21-metro.webp" alt="v0.21.0 underground metro station" /></a></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><sub><strong>Underground Metro Station:</strong> procedural concrete/tile surfaces, wet platform puddles, benches, light switches and technical rooms.</sub></td>
  </tr>
  <tr>
    <td align="center"><a href="./docs/media/compare/v0.20-metro-entrance.webp"><img src="./docs/media/compare/v0.20-metro-entrance.webp" alt="v0.20.0 metro entrance" /></a></td>
    <td align="center"><a href="./docs/media/compare/v0.21-metro-entrance.webp"><img src="./docs/media/compare/v0.21-metro-entrance.webp" alt="v0.21.0 metro entrance" /></a></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><sub><strong>Metro Entrance House:</strong> glazed concrete headhouse, yellow bollards, freestanding <code>M</code> totem and station diagram.</sub></td>
  </tr>
  <tr>
    <td align="center"><a href="./docs/media/compare/v0.20-lab.webp"><img src="./docs/media/compare/v0.20-lab.webp" alt="v0.20.0 underwater lab" /></a></td>
    <td align="center"><a href="./docs/media/compare/v0.21-lab.webp"><img src="./docs/media/compare/v0.21-lab.webp" alt="v0.21.0 underwater lab" /></a></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><sub><strong>Underwater Laboratory:</strong> beacon position lights visible across deep water alongside reworked rusty hull &amp; leg materials.</sub></td>
  </tr>
  <tr>
    <td align="center"><a href="./docs/media/compare/v0.20-weather.webp"><img src="./docs/media/compare/v0.20-weather.webp" alt="v0.20.0 snow and surface" /></a></td>
    <td align="center"><a href="./docs/media/compare/v0.21-weather.webp"><img src="./docs/media/compare/v0.21-weather.webp" alt="v0.21.0 snow footprints and surface" /></a></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><sub><strong>Weather &amp; Surface Tracks:</strong> snow boot prints (plus mud tracks, breath in frost and puddle ripples) alongside upgraded structures.</sub></td>
  </tr>
</table>

### `v0.21.0` highlights

<table>
  <tr>
    <td width="50%" align="center">
      <a href="./docs/media/v0.21/large-rig-ext.webp"><img src="./docs/media/v0.21/large-rig-ext.webp" alt="Large Oil Rig seen from the sea" /></a><br />
      <sub><strong>Large Oil Rig (Exterior):</strong> multi-deck offshore platform with helipad, flare boom, sub moonpool and heavy guards.</sub>
    </td>
    <td width="50%" align="center">
      <a href="./docs/media/v0.21/large-rig-deck.webp"><img src="./docs/media/v0.21/large-rig-deck.webp" alt="Large Oil Rig deck L4 and grated walkways" /></a><br />
      <sub><strong>Large Oil Rig (Decks &amp; Grating):</strong> weathered piping, deck signage, openable vent shafts and see-through steel mesh.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <a href="./docs/media/v0.21/stage-t-combat.webp"><img src="./docs/media/v0.21/stage-t-combat.webp" alt="Stage T firefight with shotgun tracer bolts and cover" /></a><br />
      <sub><strong>Stage T — Ballistics &amp; Cover AI:</strong> live tracers, surface impacts and flanking/healing tactical guards behind industrial cover.</sub>
    </td>
    <td width="50%" align="center">
      <a href="./docs/media/v0.21/character-3d-inventory.webp"><img src="./docs/media/v0.21/character-3d-inventory.webp" alt="Rotatable 3D survivor figure wearing armor and field pack in inventory" /></a><br />
      <sub><strong>3D Dressed Survivor &amp; Field Pack:</strong> rotatable 3D figure displaying equipped helmet, vest, apron, boots and +12 slot backpack.</sub>
    </td>
  </tr>
</table>

---

## Run locally, build & test

Requirements: **Node.js 22** and **npm**.

```bash
git clone --single-branch --branch dev/v0.22.0-outpost-fauna-2 https://github.com/rsvora-bit/Tideland.git
cd Tideland
npm ci
npm run dev
```

For production verification (`npm run build` / `npm run preview` on `http://localhost:4173`):

```bash
npm test
npm run build
npm run preview
```

- Playtest checklists: [`docs/v0.22/PLAYTEST.md`](./docs/v0.22/PLAYTEST.md) (Czech) · [`docs/v0.21/WINDOWS-PLAYTEST.md`](./docs/v0.21/WINDOWS-PLAYTEST.md)
- Full change history & unreleased candidate notes: [`CHANGELOG.md`](./CHANGELOG.md)
- Planning & stage measurements: [`docs/V0.21.0-SURVIVAL-2-PLAN.md`](./docs/V0.21.0-SURVIVAL-2-PLAN.md) · [`docs/v0.21/INTEGRATION.md`](./docs/v0.21/INTEGRATION.md) · [`docs/v0.22/PERFORMANCE.md`](./docs/v0.22/PERFORMANCE.md)

**Source version:** v0.21.0 / EA-21.0

This branch develops v0.22.0; the version number changes with the release. Everything can be tried at once: press F1, type `testmode on`, then for example `ship dock`; see the [console commands](./docs/CONSOLE-COMMANDS.md).

## Release timeline & links

| Release | Date (UTC) | Highlights | Links |
| --- | --- | --- | --- |
| `v0.22.0` | In development | Outpost, Harbor, deep metro under the whole map, horses, new animals, garden, cargo ship, balloon, wrecks | [State of each area](./docs/v0.22/) · [Changelog](./CHANGELOG.md) |
| **v0.21.0** | 2026-12-29 | Survival 2.0, Large/Small Oil Rigs, Stage T combat, 3D survivor, footprints | [Playtest guide](./docs/v0.21/WINDOWS-PLAYTEST.md) · [Changelog](./CHANGELOG.md) |
| **v0.20.0** | 2026-12-27 | World & Survival Overhaul — roads, rail, metro, snowfall, deep sea & labs | [GitHub Release](https://github.com/rsvora-bit/Tideland/releases/tag/v0.20.0) · [Notes](./docs/releases/v0.20.0.md) |
| **v0.19.0** | 2026-12-25 | Player Experience — reworked island visual overhaul, map & drawn research tree | [GitHub Release](https://github.com/rsvora-bit/Tideland/releases/tag/v0.19.0) · [Notes](./docs/releases/v0.19.0.md) |
| **v0.18.0** | 2026-12-17 | Living World — fauna, dynamic weather, coastal scavenging & salvage | [GitHub Release](https://github.com/rsvora-bit/Tideland/releases/tag/v0.18.0) · [Notes](./docs/releases/v0.18.0.md) |
| **v0.17.0** | 2026-12-14 | World Overhaul — Development Island, world survival foundations & materials | [GitHub Release](https://github.com/rsvora-bit/Tideland/releases/tag/v0.17.0) |
| **v0.16.0** | 2026-12-06 | Interface & Benchmark 2.0 — reworked menus, save slots & benchmarks | [GitHub Release](https://github.com/rsvora-bit/Tideland/releases/tag/v0.16.0) |
| **v0.15.0** | 2026-12-05 | First version of this comparison | [GitHub tag](https://github.com/rsvora-bit/Tideland/tree/v0.15.0) |

---

<div align="center">

**Tideland is an early-access project** directed by Roman ([`rsvora-bit`](https://github.com/rsvora-bit)) with scoped AI agent collaboration ([`AGENTS.md`](./AGENTS.md)).

[Play](https://rsvora-bit.github.io/Tideland/) · [Project website](https://rsvora-bit.github.io/Tideland/project/) · [Launcher](https://github.com/rsvora-bit/Tideland-Launcher) · [Issues](https://github.com/rsvora-bit/Tideland/issues)

</div>
