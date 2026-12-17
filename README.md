<div align="center">

# TIDELAND

**A world to survive. A shore to call home.**

A first-person procedural island survival game for the browser.

[**Play Tideland**](https://rsvora-bit.github.io/Tideland/) · [Version archive](https://rsvora-bit.github.io/Tideland/versions/) · [GitHub Releases](https://github.com/rsvora-bit/Tideland/releases)

![Tideland gameplay from the published v0.15.0 build](./website/assets/screenshots/releases/v0.15.0_b71f9836f28b_gameplay.jpg)

*Gameplay captured from the published v0.15.0 build · source `b71f9836f28b34af47ff12284430cd02542dbb51`*

</div>

Tideland is an original browser survival sandbox built around exploration, resource gathering, crafting, building, survival systems and persistent procedural worlds. It uses its own island setting and visual direction. The public game and archived releases are available at the links above.

## Play

- **Current public game:** [Play Tideland](https://rsvora-bit.github.io/Tideland/)
- **Historical builds:** [Version archive](https://rsvora-bit.github.io/Tideland/versions/)
- **Release notes:** [Published GitHub Releases](https://github.com/rsvora-bit/Tideland/releases)
- **Latest published release:** [GitHub Releases](https://github.com/rsvora-bit/Tideland/releases/latest) (`v0.17.0`)
- **Notes for this source version (unpublished release candidate):** [Tideland v0.18.0 — Living World](./docs/releases/v0.18.0.md) · [Published v0.17.0 notes](./docs/releases/v0.17.0.md)

The published release and playable archive are listed at the links above. Source checkpoints do not imply public deployment.

## The game

Tideland combines a seeded archipelago and regional biomes with day/night, weather, gathering, survival needs, crafting, research, construction and local save slots. Existing world generations remain loadable on their original deterministic layouts.

The project is built with TypeScript, Three.js, Rapier 3D and Vite. Its custom DOM interface supports keyboard and mouse controls and English/Czech localization.

![Tideland main menu from the published v0.15.0 build](./website/assets/screenshots/releases/v0.15.0_b71f9836f28b_menu.jpg)

## Development status

`v0.18.0 — Living World` is an **unpublished release candidate** on `dev/v0.18.0-living-world` (latest published public version remains [v0.17.0](./docs/releases/v0.17.0.md)). `v0.18.0` delivers `128 m` spatial vegetation culling, per-instance authored tree LODs (`RB-1`), shoreline damp-sand sheen, storm splash tuning, Tech Tree focus recovery, three-tier CI routing, and isolated Development Island previews (`CP03` impostor, `CP05` 7-family KTX2, `CP06` water/atmosphere, `CP07` biome diversity) while retaining original normal-world defaults. See the [v0.18.0 candidate notes](./docs/releases/v0.18.0.md), [CHANGELOG](./CHANGELOG.md), and [roadmap](./docs/ROADMAP-WEB.md) for `v0.19.0` follow-up work.

**Source version:** v0.18.0 / EA-18.0

## Run locally

Requirements: Node.js 22 and npm.

```bash
git clone https://github.com/rsvora-bit/Tideland.git
cd Tideland
npm ci
npm run dev
```

Run the unit suite and production build with:

```bash
npm test
npm run build
```

Browser QA and specialized tooling are described in [development roadmap](./docs/ROADMAP-WEB.md) and each tool's README. Do not copy `node_modules` between operating systems; install dependencies on the target platform.

## Documentation

- [Development roadmap](./docs/ROADMAP-WEB.md)
- [Changelog](./CHANGELOG.md)
- [Current development progress](./docs/OVERNIGHT-PROGRESS.md) · [Local project website preview](./docs/WEBSITE.md)
- [Design direction](./docs/DESIGN-RENAISSANCE.md)
- [Release and archive policy](./docs/RELEASE-AND-RENAME.md)
- [Release documentation index](./docs/releases/README.md) (published release records and clearly identified historical drafts)

## Technology

| Area | Technology |
| --- | --- |
| Language and build | TypeScript, Vite |
| 3D rendering | Three.js, WebGL |
| Physics | Rapier 3D |
| Automated tests | Vitest, Playwright |

Tideland is an early-access development project. The roadmap can change as gameplay, compatibility and performance work is validated.
