# v0.19 UI concepts (for Roman's approval)

A functional version runs in the game with `?ui=v19` (QA/DEV), see [the handoff](../../worklog/2026-12-21/V0.19.0-UI-CANDIDATE-HANDOFF.md).

Design proposals only; nothing here is part of the game bundle. Serve the repository root over HTTP and open `docs/design/v0.19-ui-concepts/index.html`,
or build one self-contained file: `node tools/world-art/ui/pack-standalone.mjs <out.html>`.

- Screens: `?screen=loading|menu|pause|inventory|map|hud`; states `&state=leave|loot|drag|hit|low|build`; `&clean=1` hides the review bar. Tab, M and Esc work.
- Tokens continue `src/ui/design-system.css`. Type: Barlow and Barlow Condensed (SIL OFL, licence in `fonts/`). Copper = primary action, sea = secondary.
- Rust is a reference for clarity and layout of systems only. No Rust assets, code or branding are used.
- Key art: Blender renders of v4 assets. Map: real terrain of seed 731942; positions are indicative. Sample stats are illustrative.
- Captures and overflow/small-text checks: `node tools/world-art/ui/capture-concepts.mjs <outDir> 1920x1080,1366x768`.
