<div align="center">

# TIDELAND

**A world to survive. A shore to call home.**

Explore. Gather. Craft. Build. Survive.

An original first-person island survival sandbox built with TypeScript, Three.js and Rapier 3D — playable directly in the browser.

**Release · v0.21.0 — Survival 2**

[**PLAY TIDELAND**](https://rsvora-bit.github.io/Tideland/) · [**PROJECT WEBSITE**](https://rsvora-bit.github.io/Tideland/project/) · [**VERSION ARCHIVE**](https://rsvora-bit.github.io/Tideland/versions/) · [**TIDELAND LAUNCHER**](https://github.com/rsvora-bit/Tideland-Launcher) · [**WINDOWS PLAYTEST GUIDE**](./docs/v0.21/WINDOWS-PLAYTEST.md)

<br />

[![Large Oil Rig silhouetted against snowy coastal peaks in v0.21.0 candidate](./docs/media/v0.21/large-rig-ext.webp)](./docs/media/v0.21/large-rig-ext.webp)

<sub>Large Oil Rig in <code>v0.21.0 — Survival 2</code> (seed <code>731942</code>, High quality, 1280×720).</sub>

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

### What the launcher supports (Stage 1: Windows 10/11 — `v0.2.0`)

- **Local dev workflow:** Detects an existing local Tideland checkout read-only, shows git branch/commit/build state, and runs streaming `npm run build` on demand without ever altering git state inside your game repo.
- **Multi-branch `git-cache` builds:** Checks `main` and `dev/*` branches for new commits in an isolated app-data cache, fetches CI status badges, and builds standalone playable snapshots side by side (`Pin` / cleanup included).
- **Local `.zip` builds & GitHub Releases:** Imports zipped `dist/` archives (with zip-slip path validation) and lists Tideland GitHub Releases & notes.
- **Save & profile safety:** Switches cleanly between system Chrome and an isolated browser profile, supports per-channel ports (`4173` stable / `4174` dev) to prevent save collisions, manages `.json` backups, and includes a simplified **Friend Mode** plus sanitized diagnostics export.
- **Benchmark flags (experimental):** Optional `--disable-frame-rate-limit`, `--disable-gpu-vsync` and fixed `--window-size` launch arguments.
- **Planned (Stage 2 / future):** macOS build support (`arm64` / Intel, see launcher `docs/ROADMAP.md`) and attaching downloadable `dist.zip` release assets on `rsvora-bit/Tideland` GitHub Releases (until attached, release tags are listed with notes without an automatic bundle download).

---

## Visual evolution: `v0.16.0` → `v0.21.0`

All comparison frames below were captured at `1280 × 720` (High graphics preset, fixed seed `731942`, ~10:30 clear sky, camera sway paused):

- **`v0.16.0` – `v0.18.0`** run world generation 5 / `worldRevision: 6` (legacy grass, low-poly trees, early Field Inventory UI). For **Landscape**, the biome sampler chose the nearest open temperate forest vantage at `(112.58, 7.28, 65.00)`.
- **`v0.19.0`** (`worldRevision: 9`) introduced reworked terrain materials, denser flora, clouds/sky atmosphere, 3D survivor preview and the redesigned HUD/UI.
- **`v0.20.0`** (`worldRevision: 13`) added the road/rail/metro transport network, snowfall and deep sea with submarines & laboratories.
- **`v0.21.0` (candidate)** (`worldRevision: 14`) expands survival tools, offshore rigs, tactical firearm combat, snowy/wet footprints and a rotatable dressed 3D survivor. On `v0.19.0`–`v0.21.0`, **Landscape** is shown from the equivalent temperate forest ridge vantage `(130.0, 24.62, 0.0)` facing uphill toward `(71.5, 53.01, 0.0)`.

### Key milestones at a glance (`v0.16.0` → `v0.18.0` → `v0.20.0` → `v0.21.0`)

<table>
  <tr>
    <th>Scene</th>
    <th width="23%"><code>v0.16.0</code> (rev 6)</th>
    <th width="23%"><code>v0.18.0</code> (rev 6)</th>
    <th width="23%"><code>v0.20.0</code> (rev 13)</th>
    <th width="23%"><code>v0.21.0</code> candidate (rev 14)</th>
  </tr>
  <tr>
    <td><strong>Main Menu</strong></td>
    <td><a href="./docs/media/history/v0.16.0/menu.webp"><img src="./docs/media/history/v0.16.0/menu.webp" alt="v0.16.0 main menu" /></a></td>
    <td><a href="./docs/media/history/v0.18.0/menu.webp"><img src="./docs/media/history/v0.18.0/menu.webp" alt="v0.18.0 main menu" /></a></td>
    <td><a href="./docs/media/history/v0.20.0/menu.webp"><img src="./docs/media/history/v0.20.0/menu.webp" alt="v0.20.0 main menu" /></a></td>
    <td><a href="./docs/media/history/v0.21.0/menu.webp"><img src="./docs/media/history/v0.21.0/menu.webp" alt="v0.21.0 main menu" /></a></td>
  </tr>
  <tr>
    <td><strong>Spawn Vista</strong></td>
    <td><a href="./docs/media/history/v0.16.0/spawn.webp"><img src="./docs/media/history/v0.16.0/spawn.webp" alt="v0.16.0 spawn" /></a></td>
    <td><a href="./docs/media/history/v0.18.0/spawn.webp"><img src="./docs/media/history/v0.18.0/spawn.webp" alt="v0.18.0 spawn" /></a></td>
    <td><a href="./docs/media/history/v0.20.0/spawn.webp"><img src="./docs/media/history/v0.20.0/spawn.webp" alt="v0.20.0 spawn" /></a></td>
    <td><a href="./docs/media/history/v0.21.0/spawn.webp"><img src="./docs/media/history/v0.21.0/spawn.webp" alt="v0.21.0 spawn" /></a></td>
  </tr>
  <tr>
    <td><strong>Forest Landscape</strong><br /><sub>(nearest equivalent vantage across rev 6 vs rev 9+)</sub></td>
    <td><a href="./docs/media/history/v0.16.0/landscape.webp"><img src="./docs/media/history/v0.16.0/landscape.webp" alt="v0.16.0 landscape" /></a></td>
    <td><a href="./docs/media/history/v0.18.0/landscape.webp"><img src="./docs/media/history/v0.18.0/landscape.webp" alt="v0.18.0 landscape" /></a></td>
    <td><a href="./docs/media/history/v0.20.0/landscape.webp"><img src="./docs/media/history/v0.20.0/landscape.webp" alt="v0.20.0 landscape" /></a></td>
    <td><a href="./docs/media/history/v0.21.0/landscape.webp"><img src="./docs/media/history/v0.21.0/landscape.webp" alt="v0.21.0 landscape" /></a></td>
  </tr>
  <tr>
    <td><strong>Inventory &amp; Crafting</strong></td>
    <td><a href="./docs/media/history/v0.16.0/inventory.webp"><img src="./docs/media/history/v0.16.0/inventory.webp" alt="v0.16.0 inventory" /></a></td>
    <td><a href="./docs/media/history/v0.18.0/inventory.webp"><img src="./docs/media/history/v0.18.0/inventory.webp" alt="v0.18.0 inventory" /></a></td>
    <td><a href="./docs/media/history/v0.20.0/inventory.webp"><img src="./docs/media/history/v0.20.0/inventory.webp" alt="v0.20.0 inventory" /></a></td>
    <td><a href="./docs/media/history/v0.21.0/inventory.webp"><img src="./docs/media/history/v0.21.0/inventory.webp" alt="v0.21.0 inventory" /></a></td>
  </tr>
</table>

<details>
<summary><strong>Full 6-version archive (`v0.16.0`, `v0.17.0`, `v0.18.0`, `v0.19.0`, `v0.20.0`, `v0.21.0`)</strong></summary>

#### `v0.16.0` (rev 6)
<table>
  <tr>
    <td width="25%" align="center"><a href="./docs/media/history/v0.16.0/menu.webp"><img src="./docs/media/history/v0.16.0/menu.webp" alt="v0.16.0 menu" /></a><br /><sub>Menu</sub></td>
    <td width="25%" align="center"><a href="./docs/media/history/v0.16.0/spawn.webp"><img src="./docs/media/history/v0.16.0/spawn.webp" alt="v0.16.0 spawn" /></a><br /><sub>Spawn</sub></td>
    <td width="25%" align="center"><a href="./docs/media/history/v0.16.0/landscape.webp"><img src="./docs/media/history/v0.16.0/landscape.webp" alt="v0.16.0 landscape" /></a><br /><sub>Landscape (equiv.)</sub></td>
    <td width="25%" align="center"><a href="./docs/media/history/v0.16.0/inventory.webp"><img src="./docs/media/history/v0.16.0/inventory.webp" alt="v0.16.0 inventory" /></a><br /><sub>Inventory</sub></td>
  </tr>
</table>

#### `v0.17.0` (rev 6)
<table>
  <tr>
    <td width="25%" align="center"><a href="./docs/media/history/v0.17.0/menu.webp"><img src="./docs/media/history/v0.17.0/menu.webp" alt="v0.17.0 menu" /></a><br /><sub>Menu</sub></td>
    <td width="25%" align="center"><a href="./docs/media/history/v0.17.0/spawn.webp"><img src="./docs/media/history/v0.17.0/spawn.webp" alt="v0.17.0 spawn" /></a><br /><sub>Spawn</sub></td>
    <td width="25%" align="center"><a href="./docs/media/history/v0.17.0/landscape.webp"><img src="./docs/media/history/v0.17.0/landscape.webp" alt="v0.17.0 landscape" /></a><br /><sub>Landscape (equiv.)</sub></td>
    <td width="25%" align="center"><a href="./docs/media/history/v0.17.0/inventory.webp"><img src="./docs/media/history/v0.17.0/inventory.webp" alt="v0.17.0 inventory" /></a><br /><sub>Inventory</sub></td>
  </tr>
</table>

#### `v0.18.0` (rev 6)
<table>
  <tr>
    <td width="25%" align="center"><a href="./docs/media/history/v0.18.0/menu.webp"><img src="./docs/media/history/v0.18.0/menu.webp" alt="v0.18.0 menu" /></a><br /><sub>Menu</sub></td>
    <td width="25%" align="center"><a href="./docs/media/history/v0.18.0/spawn.webp"><img src="./docs/media/history/v0.18.0/spawn.webp" alt="v0.18.0 spawn" /></a><br /><sub>Spawn</sub></td>
    <td width="25%" align="center"><a href="./docs/media/history/v0.18.0/landscape.webp"><img src="./docs/media/history/v0.18.0/landscape.webp" alt="v0.18.0 landscape" /></a><br /><sub>Landscape (equiv.)</sub></td>
    <td width="25%" align="center"><a href="./docs/media/history/v0.18.0/inventory.webp"><img src="./docs/media/history/v0.18.0/inventory.webp" alt="v0.18.0 inventory" /></a><br /><sub>Inventory</sub></td>
  </tr>
</table>

#### `v0.19.0` (rev 9)
<table>
  <tr>
    <td width="25%" align="center"><a href="./docs/media/history/v0.19.0/menu.webp"><img src="./docs/media/history/v0.19.0/menu.webp" alt="v0.19.0 menu" /></a><br /><sub>Menu</sub></td>
    <td width="25%" align="center"><a href="./docs/media/history/v0.19.0/spawn.webp"><img src="./docs/media/history/v0.19.0/spawn.webp" alt="v0.19.0 spawn" /></a><br /><sub>Spawn</sub></td>
    <td width="25%" align="center"><a href="./docs/media/history/v0.19.0/landscape.webp"><img src="./docs/media/history/v0.19.0/landscape.webp" alt="v0.19.0 landscape" /></a><br /><sub>Landscape (equiv.)</sub></td>
    <td width="25%" align="center"><a href="./docs/media/history/v0.19.0/inventory.webp"><img src="./docs/media/history/v0.19.0/inventory.webp" alt="v0.19.0 inventory" /></a><br /><sub>Inventory</sub></td>
  </tr>
</table>

#### `v0.20.0` (rev 13)
<table>
  <tr>
    <td width="25%" align="center"><a href="./docs/media/history/v0.20.0/menu.webp"><img src="./docs/media/history/v0.20.0/menu.webp" alt="v0.20.0 menu" /></a><br /><sub>Menu</sub></td>
    <td width="25%" align="center"><a href="./docs/media/history/v0.20.0/spawn.webp"><img src="./docs/media/history/v0.20.0/spawn.webp" alt="v0.20.0 spawn" /></a><br /><sub>Spawn</sub></td>
    <td width="25%" align="center"><a href="./docs/media/history/v0.20.0/landscape.webp"><img src="./docs/media/history/v0.20.0/landscape.webp" alt="v0.20.0 landscape" /></a><br /><sub>Landscape (equiv.)</sub></td>
    <td width="25%" align="center"><a href="./docs/media/history/v0.20.0/inventory.webp"><img src="./docs/media/history/v0.20.0/inventory.webp" alt="v0.20.0 inventory" /></a><br /><sub>Inventory</sub></td>
  </tr>
</table>

#### `v0.21.0` candidate (rev 14)
<table>
  <tr>
    <td width="25%" align="center"><a href="./docs/media/history/v0.21.0/menu.webp"><img src="./docs/media/history/v0.21.0/menu.webp" alt="v0.21.0 menu" /></a><br /><sub>Menu</sub></td>
    <td width="25%" align="center"><a href="./docs/media/history/v0.21.0/spawn.webp"><img src="./docs/media/history/v0.21.0/spawn.webp" alt="v0.21.0 spawn" /></a><br /><sub>Spawn</sub></td>
    <td width="25%" align="center"><a href="./docs/media/history/v0.21.0/landscape.webp"><img src="./docs/media/history/v0.21.0/landscape.webp" alt="v0.21.0 landscape" /></a><br /><sub>Landscape (equiv.)</sub></td>
    <td width="25%" align="center"><a href="./docs/media/history/v0.21.0/inventory.webp"><img src="./docs/media/history/v0.21.0/inventory.webp" alt="v0.21.0 inventory" /></a><br /><sub>Inventory</sub></td>
  </tr>
</table>

</details>

---

## What's new in `v0.21.0` (Before / After vs. `v0.20.0`)

Same island seed (`731942`) and matched camera coordinates on both builds:

<table>
  <tr>
    <th width="50%"><code>v0.20.0</code> (Before)</th>
    <th width="50%"><code>v0.21.0</code> candidate (After)</th>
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
git clone --single-branch --branch dev/v0.21.0-survival-2 https://github.com/rsvora-bit/Tideland.git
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

- Detailed Windows playtest checklist: [`docs/v0.21/WINDOWS-PLAYTEST.md`](./docs/v0.21/WINDOWS-PLAYTEST.md)
- Full change history & unreleased candidate notes: [`CHANGELOG.md`](./CHANGELOG.md)
- Planning & stage measurements: [`docs/V0.21.0-SURVIVAL-2-PLAN.md`](./docs/V0.21.0-SURVIVAL-2-PLAN.md) · [`docs/v0.21/INTEGRATION.md`](./docs/v0.21/INTEGRATION.md)

**Source version:** v0.21.0 / EA-21.0

## Release timeline & links

| Release | Date (UTC) | Highlights | Links |
| --- | --- | --- | --- |
| `v0.21.0` (candidate) | In development | Survival 2.0, Large/Small Oil Rigs, Stage T combat, 3D survivor, footprints | [Playtest guide](./docs/v0.21/WINDOWS-PLAYTEST.md) · [Changelog](./CHANGELOG.md) |
| **v0.20.0** | 2026-12-27 | World & Survival Overhaul — roads, rail, metro, snowfall, deep sea & labs | [GitHub Release](https://github.com/rsvora-bit/Tideland/releases/tag/v0.20.0) · [Notes](./docs/releases/v0.20.0.md) |
| **v0.19.0** | 2026-12-25 | Player Experience — reworked island visual overhaul, map & drawn research tree | [GitHub Release](https://github.com/rsvora-bit/Tideland/releases/tag/v0.19.0) · [Notes](./docs/releases/v0.19.0.md) |
| **v0.18.0** | 2026-12-17 | Living World — fauna, dynamic weather, coastal scavenging & salvage | [GitHub Release](https://github.com/rsvora-bit/Tideland/releases/tag/v0.18.0) · [Notes](./docs/releases/v0.18.0.md) |
| **v0.17.0** | 2026-12-14 | World Overhaul — Development Island, world survival foundations & materials | [GitHub Release](https://github.com/rsvora-bit/Tideland/releases/tag/v0.17.0) |
| **v0.16.0** | 2026-12-06 | Interface & Benchmark 2.0 — reworked menus, save slots & benchmarks | [GitHub Release](https://github.com/rsvora-bit/Tideland/releases/tag/v0.16.0) |

---

<div align="center">

**Tideland is an early-access project** directed by Roman ([`rsvora-bit`](https://github.com/rsvora-bit)) with scoped AI agent collaboration ([`AGENTS.md`](./AGENTS.md)).

[Play](https://rsvora-bit.github.io/Tideland/) · [Project website](https://rsvora-bit.github.io/Tideland/project/) · [Launcher](https://github.com/rsvora-bit/Tideland-Launcher) · [Issues](https://github.com/rsvora-bit/Tideland/issues)

</div>
