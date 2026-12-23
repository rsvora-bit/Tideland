# Windows test of the v0.19 candidate

Branch `transfer/claude-v019-final-integration`. Needs Node.js 22 and Chrome with hardware acceleration on. Dev, main and tags are unchanged.

## Start

In a separate folder, so the working copy stays as it is:

```
git clone --single-branch --branch transfer/claude-v019-final-integration https://github.com/rsvora-bit/Tideland.git tideland-v019-test
cd tideland-v019-test
npm ci
npm run build
npm run preview
```

Open `http://localhost:4173`. Check that `git rev-parse HEAD` matches the commit in the handover message. Saves belong to the web address, so existing worlds do not appear here. The game has no world export or import, and v0.9.0 and v0.9.1 saves already pass automated tests.

## Checklist

1. **Distant trees:** crowns stay full to about 200 m, no specks or floating tips. Look while running too.
2. **Detail changes:** run toward trees (60–75 m) and rocks (85 m). Nothing should jump.
3. **Biomes:** forest, meadow, marsh, coast, dry land, snow. Look for bare ground, wrong textures, floating objects.
4. **Landmarks:** all eight. Simple shapes are known; report holes, black surfaces and places you fall through.
5. **Held items:** tools, weapons, food and materials at the narrowest and widest field of view. Do hands cover the HUD?
6. **Drops:** drop several items, save, reload. Placeable stations drop as a bag; that is known.
7. **Czech:** crosshair names, hammer menu, building messages, stations, notifications.
8. **Controls:** Escape and mouse capture, Alt+Tab, compass across north.
9. **Saves:** new world, save, close the tab, open it again: position, inventory and buildings stay.
10. **Performance:** Quick and Cinematic benchmark, three runs each, no other programs running.

## Check again after the final hotfix (2026-12-23)

- Turn fast with VSync on, then off, then with an FPS limit. The picture should move evenly in all three. Note the refresh rate of the display.
- Menu: water moves evenly; no black step after loading. Try all four backgrounds.
- Settings: search for `vsync`, `fps`, `motion blur`, `preset`, also in Czech.
- Torch: unlit at first, right mouse button, save and load, another item in hand.
- Development Island: console (F1), `join island`. No brown squares, rocks and ores on the ground.
- Both benchmarks: the walk feels calm, the campfire clearing burns, the exported file opens.

## With each screenshot

Position (F3), seed, graphics settings, resolution, and what is wrong. For benchmarks, export the result.
