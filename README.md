<div align="center">

# TIDELAND

**A world to survive. A shore to call home.**

Explore. Gather. Craft. Build. Survive.

An original first-person island survival sandbox, playable directly in your browser.

**Early Access · v0.18.0 — Living World**

[**PLAY TIDELAND**](https://rsvora-bit.github.io/Tideland/) · [**PROJECT WEBSITE**](https://rsvora-bit.github.io/Tideland/project/) · [Version Archive](https://rsvora-bit.github.io/Tideland/versions/) · [Latest Release](https://github.com/rsvora-bit/Tideland/releases/tag/v0.18.0)

<br />

[![Tideland v0.18.0 — Living World gameplay overview](./website/assets/screenshots/releases/v0.18.0_fc9b003e4cea_gameplay.jpg)](https://rsvora-bit.github.io/Tideland/)

<sub>Captured directly from published Tideland v0.18.0 (<code>fc9b003e4cea</code>) at 1920 × 1080 on High graphics settings.</sub>

</div>

---

## Discover Tideland

Tideland is a single-player survival sandbox set on a procedurally generated archipelago. Explore beaches, forests and mountain regions, gather resources, build a home and progress through crafting and research. Dynamic weather, a day/night cycle, wildlife and hostile scavengers make the island a place to survive rather than just a landscape to explore.

The game has its own coastal-industrial visual identity and runs on a custom TypeScript, Three.js and Rapier 3D stack. Rust is a design reference, not a source of copied game assets.

### Play & explore the project

| Destination | What's there |
| --- | --- |
| [**Play the latest version**](https://rsvora-bit.github.io/Tideland/) | Start playing in your browser. |
| [**Official project website**](https://rsvora-bit.github.io/Tideland/project/) | Roadmap, development history, release gallery and project information. |
| [**Living World — v0.18.0**](https://rsvora-bit.github.io/Tideland/versions/v0.18.0/) | Play the preserved release snapshot with isolated archive saves. |
| [**Version archive**](https://rsvora-bit.github.io/Tideland/versions/) | Explore 18 preserved playable releases, from v0.7.7 to v0.18.0. |
| [**GitHub releases**](https://github.com/rsvora-bit/Tideland/releases) | Release notes and version history. |

## Screenshots — v0.18.0 Living World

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

## Game features

- **Explore:** seeded island worlds, distinct biomes, roads, landmarks and salvage locations.
- **Survive:** hunger, thirst, temperature, weather, hunting and combat.
- **Craft and progress:** tools, equipment, workbenches, recipes, research and resource processing.
- **Build:** construct shelters, manage storage, stations and base systems.
- **Keep your world:** local persistent save slots and compatibility with historical world layouts.
- **Customize:** graphics and input settings, English/Czech localization and developer testing tools.

## Latest release — Living World

**v0.18.0 / EA-18.0 · Published December 17, 2026**

- Spatial vegetation culling and per-instance tree LOD transitions, with stable nearby shadows and falling-tree ownership.
- Improved coastal wet-sand appearance and storm splash behavior.
- Tech Tree focus recovery after loading a saved world, plus better frame-stall diagnostics.
- Isolated Development Island previews for distant vegetation impostors, compressed materials, water and atmosphere, and biome diversity. Ordinary worlds retain their original approved defaults.
- Cross-platform validation on Windows RTX 5060 and Apple M5, with 808 local unit tests and all 28 Full Release QA jobs passing.

The Apple M5 startup budget remains a documented, owner-approved performance exception; startup optimization is planned for v0.19.0. No claim is made that every hardware performance budget passed.

[Read the release](https://github.com/rsvora-bit/Tideland/releases/tag/v0.18.0) · [Full Release QA #358](https://github.com/rsvora-bit/Tideland/actions/runs/50039424482) · [Release notes](./docs/releases/v0.18.0.md) · [Changelog](./CHANGELOG.md)

## Development roadmap

| Version | Focus | Status |
| --- | --- | --- |
| v0.18.0 | Living World | Released |
| v0.19.0 | Player Experience Overhaul | In development; prototypes and validation ongoing |
| v0.20.0 | Building 2.0 | Planned |
| v0.21.0 | Survival 2.0 | Planned |
| v0.22.0 | Combat 2.0 | Planned |
| v0.23+ | Multiplayer research and further refinement | Future, subject to validation |

The next version focuses on startup performance, player movement and physics, first-person hands and tools, animation, spatial audio, gathering feedback, early survival and selected visual improvements.

The public game is built from `main`; next-version development takes place on [`dev/v0.19.0-player-experience`](https://github.com/rsvora-bit/Tideland/tree/dev/v0.19.0-player-experience). Planned features are not yet part of the published game.

**Source version:** v0.18.0 / EA-18.0

## Run locally

Requirements: Node.js 22 and npm.

```bash
git clone https://github.com/rsvora-bit/Tideland.git
cd Tideland
npm ci
npm run dev
```

Open the URL printed by Vite. Run the unit suite and production build with:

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

Work is coordinated on the [development branch](https://github.com/rsvora-bit/Tideland/tree/dev/v0.19.0-player-experience). Commit messages credit contributing agents with GitHub co-author trailers. Experimental prototypes remain opt-in until reviewed.

See [AGENTS.md](./AGENTS.md) for collaboration rules and the [v0.19.0 plan](./docs/V0.19.0-PLAYER-EXPERIENCE-PLAN.md) for checkpoint scope.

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
