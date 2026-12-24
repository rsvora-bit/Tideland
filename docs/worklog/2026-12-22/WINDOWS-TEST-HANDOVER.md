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

## Last playtest before the release (2026-12-24)

About 45 minutes. Start with a **new world with an empty seed**, no test mode.

1. **Start:** you lie on a beach and get up. E or a mouse button skips it. Settings can switch it off.
2. **First half hour:** gather, make a hatchet and pickaxe, processor, workbench, water pouch, bed. Write down where you did not know what to do next.
3. **Sea:** walk in, swim, dive with crouch (Ctrl), come up with Space, climb out. Dive until the air runs out. Save under water and load.
4. **Mining and throwing:** the red mark lies on the visible surface of every ore and tree and moves after a hit on it. Right mouse button throws a stone; E picks everything up.
5. **Solid world:** run into boulders, ores, logs and walls of the abandoned places. Report where you pass through or get stuck, with F3 position.
6. **Storm** (`testmode on`, `weather storm`): flash, then thunder; far ones later. Rain collector fills. `weather clear`, `time noon`: puddles dry.
7. **Birds and sound with headphones:** gulls on the beach, songbirds at dawn, owls at night. Does the direction fit? Is anything too loud?
8. **Abandoned places:** `testmode on`, `places`, `tp` to a few. Walk inside, open the crate, read a note.
9. **Renewal:** pick plants, then come back after about 45 minutes of play from more than 45 m away. They have grown again.
10. **Development Island** from the menu, Shift+F3: travel to every zone, try weather, sounds and supplies.
11. **Benchmarks:** Quick three times, Cinematic once (about five minutes). The walk stays at eye height; export the results.
12. **Old save:** open one, check base, crates and items. The land stays as it was.
13. **All in Czech and once in English:** report texts in the wrong language.

### Added by the last package

Containers, new trees and the denser woods need a **new world**. The other points work in old worlds too.

1. **Swimming:** walk into the sea with a hatchet in hand. The hatchet goes away, the arms stroke by turns; dive with Ctrl and they stroke together. Stop: they move slowly. Climb out: the hatchet is back in the same slot.
2. **Counter:** Settings, show FPS, and F3. Turn fast, walk, sprint, in the forest and on the coast, with VSync on, off and with limits 60 and 120. Compare FPS with an outside tool such as PresentMon if you have one; the browser cannot count the pictures the display showed.
3. **Woods:** walk through forest, marsh edge and coast. Look for trees in the road, in rocks, floating on slopes, and places you cannot get through.
4. **Birds and small animals:** no two birds in one place; fell a tree with a bird in it. Squirrels in the forest, crabs on the beach, frogs and dragonflies at the marsh, butterflies on the meadow by day.
5. **Solid wood and stone:** run and sprint into fallen trunks, thick branches, stones, posts and signs. Needles, twigs, leaves and grass are soft on purpose.
6. **Red cross:** hit it, then miss it, several times on a tree and on each ore. A precise hit sounds different and gives more.
7. **Barrels and crates:** follow a road. Break a blue and a yellow barrel, open a crate, save and load: they stay empty. They return after 25 to 45 minutes of play when you are far away.
8. **Map (M):** zoom to the limit, move, switch layers, add markers, save and load.
9. **Workbenches and kitchen:** build all three benches, research, field kitchen; cook goulash and eat it. On the Development Island the station yard has everything ready.

### Added by the release closure (2026-12-24)

- The build shows **v0.19.0 / EA-19.0** in the menu and at the foot of Settings, without the word candidate.
- The moving coast picture runs in the menu and while loading. With hardware acceleration switched off in Chrome it may stand still, but the game must load.

### Added by the final hotfix

1. **Red cross:** strike it on every ore. No jerk of the picture; a precise hit still gives more and sounds different.
2. **Workbench:** press E at bench I. The tree opens at once. Drag, wheel, search, benches I to III, research one node, craft in the second tab. Repeat in Czech and English, at 1920×1080 and 2560×1440.
3. **Kitchen, inventory, F3:** nothing covers anything else. Press a recipe without its ingredients: the message is readable.
4. **Barrels:** hit points fall with every blow; save and load half broken ones.
5. **Getting up:** new world, press E. Hands push the body up, then the rock returns. Try it with camera shake off.
6. **Samples on the Development Island:** aim at the coloured balls and read their detail.

Codex on the RTX 5060, with the setup under Measurements below:

```powershell
node scripts/qa/player/swim-wake-qa.mjs
node scripts/qa/gameplay/marks-throwing-qa.mjs
node scripts/qa/gameplay/weather-water-qa.mjs
node scripts/qa/world/living-nature-qa.mjs
node scripts/qa/world/outposts-qa.mjs
node scripts/qa/world/solid-world-qa.mjs
node scripts/qa/rendering/development-yards-qa.mjs
node scripts/qa/visual/asset-requests-qa.mjs
node scripts/qa/player/first-half-hour-qa.mjs
node scripts/qa/gameplay/containers-cooking-qa.mjs
node scripts/qa/world/critters-qa.mjs
node scripts/qa/world/solid-audit-qa.mjs
node scripts/qa/ui/map-qa.mjs
node scripts/qa/gameplay/strike-hitch-qa.mjs
node scripts/qa/tech-tree/tech-tree-qa.mjs
$env:TIDELAND_QA_HEADED="1"; node scripts/qa/rendering/frame-measure-qa.mjs
```

`TIDELAND_QA_SIZE=1920x1080` takes their pictures in Full HD.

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
