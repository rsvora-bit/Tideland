# 30 December 2026 · Hotfix and deep metro

Done by Claude (Opus 5.6) for Roman on `dev/v0.22.0-outpost-fauna-2`.

**Done and checked in the game:** trees up close, smooth storms, container doors, glass, materials of Harbor and Outpost, metro entrance from afar, deep metro with nine stations, small islands, rail gravel, faster riding, faster trains that do not slow for points, chime before points, route of the ship on the map, commands `ship` and `craft`, README with all versions since v0.15.

**Decided by Roman:** no slowing before points, a warning sound instead; all engines faster. Free crafting in test mode.

**Left for the next session**

1. **First: Toolbox still freezes the whole game for about 2 s on every opening** (Roman, playing in a window, 30 December). The earlier fix measured 35.5 ms at worst in headless Chrome, so that check missed the cause. Reproduce it in a window with his settings (Ultra, 2560×1369), a real base and a full inventory; record long tasks, shader compiling, icons and saving.
1. Full benchmark on the RTX 5060: 53 scenes, about 14 minutes, against the build of `a58872cf` (42 scenes).
2. Time of the first start: shaders and planning of the railways, see [PERFORMANCE](../../v0.22/PERFORMANCE.md).
3. Switches and technical doors in deep stations; `old-save-qa.mjs`; `marks-throwing-qa.mjs` fails, as it did before this work; Full Release QA.
4. Pictures of the balloon and of new animals for the README.

**Waiting for Roman:** rewards of errands, goods of the ship and the Harbor, prices of the Outpost, recipe and fuel of the balloon, whether fire hurts the player or bases, loot in deep stations.
