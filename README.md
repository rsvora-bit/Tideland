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
- **Latest release:** [Tideland v0.16.0 — Interface & Benchmark 2.0](./docs/releases/v0.16.0.md)

v0.16.0 is the latest published release. The latest game is playable; publication of its standalone archive is being repaired. Development checkpoints are not public builds.

## The game

Tideland combines a seeded archipelago and regional biomes with day/night, weather, gathering, survival needs, crafting, research, construction and local save slots. Existing world generations remain loadable on their original deterministic layouts.

The project is built with TypeScript, Three.js, Rapier 3D and Vite. Its custom DOM interface supports keyboard and mouse controls and English/Czech localization.

![Tideland main menu from the published v0.15.0 build](./website/assets/screenshots/releases/v0.15.0_b71f9836f28b_menu.jpg)

## Development status

The active release-review branch is [`dev/v0.17.0-release-review`](https://github.com/rsvora-bit/Tideland/tree/dev/v0.17.0-release-review). Its pre-version-bump source passed all 15 CI jobs. v0.16.0 Interface & Benchmark 2.0 remains the current public release. v0.17.0 prepares the permanent Development Island, reversible world-art candidates, Developer Tools 2.0 and stability fixes with original normal-world defaults. See the [roadmap](./docs/ROADMAP-WEB.md) and [candidate notes](./docs/releases/v0.17.0.md).

**Source version:** v0.17.0 / EA-17.0 (unpublished release candidate; public v0.16.0)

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
