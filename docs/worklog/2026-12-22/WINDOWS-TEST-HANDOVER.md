# Windows test of the v0.19 candidate

Branch `dev/v0.19.0-player-experience`. Needs Node.js 22 and Chrome with hardware acceleration on. Main and release tags are unchanged.

## Start

In a separate folder, so the working copy stays as it is:

```
git clone --single-branch --branch dev/v0.19.0-player-experience https://github.com/rsvora-bit/Tideland.git tideland-v019-test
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

## Shader styles and the last fixes

- Settings → Graphics → Shader styles: try all three in the running game, on every preset. The picture changes at once. Close the browser, open it again: the choice stays.
- Look at each style at sunrise, sunset, noon, in rain, in a storm and at night. `testmode on` in the console, then `time` and `weather` (Tab shows the values).
- Look for: burnt-out light, colours that are too strong, blurred picture, repeating waves from above, flicker while turning.
- F10: the game runs on behind the console; Escape closes it and the mouse turns the view again. With the pause menu open first, the game stays paused.

## Measurements for Codex on the RTX 5060

Close other programs. Use the real refresh rate of the display and write it down. Build with the QA bridge into its own folder and serve it. PowerShell:

```powershell
$env:VITE_TIDELAND_QA="1"; npx vite build --outDir test-results/dist-qa; npx vite preview --outDir test-results/dist-qa --port 5071
```

In a second window:

```powershell
$env:CHROME_BIN="C:\Program Files\Google\Chrome\Application\chrome.exe"; $env:TIDELAND_QA_ANGLE="d3d11"; $env:TIDELAND_QA_URL="http://127.0.0.1:5071/"
node scripts/qa/rendering/shader-style-qa.mjs
node scripts/qa/rendering/shader-style-cost.mjs
node scripts/qa/rendering/shader-style-performance.mjs high on
node scripts/qa/rendering/shader-style-performance.mjs high off
node scripts/qa/rendering/ktx2-fallback-qa.mjs
node scripts/qa/world/terrain-tiling-qa.mjs
```

- Results are in `test-results/shader-style-performance/`: GPU p50 and p95, frame times and picture cost for each style, with a storm at sea and a clear night.
- The research prototype had a storm p95 of 8.53 ms on this card (1080p, High, VSync off). It was a different build, so compare styles within one run of this build: Original against the other two.
- Expected formats: BC7 textures on this card, no WebP requests for the compressed set.

## With each screenshot

Position (F3), seed, graphics settings, resolution, and what is wrong. For benchmarks, export the result.
