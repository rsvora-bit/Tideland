# Tideland Ultra Atmosphere: integration

2026-12-25. Visual research by Antigravity, branch `research/antigravity-v020-shader-overhaul`, commits `c35214c9`, `39ceac3d`, `e46fe536`, merged with its history. Their report: [research](../../worklog/2026-12-25/V020-SHADER-OVERHAUL-RESEARCH.md). Roman approved the integration; v0.20 is not released.

A fourth shader style in Settings → Graphics, in English and Czech. Original stays the default; performance presets do not choose a style.

![Original, Cinematic Coast, Ultra Atmosphere](../../screenshots/v0.20/ultra-atmosphere.webp)

## Repaired while joining

| Found in the branch | Now |
| --- | --- |
| The choice was stored, but loading knew only the older styles and went back to Original | every offered style is kept; unit and browser test |
| Foam and shine of rivers and lakes, and the limit of sea haze, changed in every style | only in Ultra Atmosphere |
| Puddles and stronger grain were only in the old ground material, which new islands replace after loading | also in the ground new islands draw |
| Changing the performance preset removed the stronger contact shadows | preset and style combine in any order |
| Rain rings on fresh water were computed without rain | only in rain |
| Low sun rose faster than the existing limit for smooth light (0.0302, limit 0.03) | strength .46 → .44, the test is unchanged |
| Four cards in a row of three | two by two |

## Checks

- Types, unit tests, QA and production build.
- `shader-style-qa` 15 of 15: both languages, saving, restart, all four presets, back to Original, no extra shader programs.
- `shader-style-production-qa` passed on the production build without test hooks.
- `weather-water-qa` 12 of 12 with wet, drying and dry ground in the new style.
- `same-picture` against the build before: Original, Cinematic and Vibrant at ten views, among them storm and river in rain; mean change 0.70 to 3.00 of 255, noise of one build 0.66 to 2.66.
- Rivers and lakes, which the research could not frame, are now views of `shader-styles.mjs`.

## Speed on the M5, 1920 × 1080

Time of one picture, processor and graphics card together (`shader-style-cost.mjs`), in ms:

| Place | High, Original | High, Ultra Atmosphere | Ultra, Original | Ultra, Ultra Atmosphere |
| --- | --- | --- | --- | --- |
| Forest at sunrise | 11.75 | 12.40 | 22.00 | 23.20 |
| Wetland in the morning | 10.45 | 11.25 | 20.25 | 21.90 |
| Coast in the evening | 9.60 | 10.15 | 19.40 | 20.55 |
| Meadow at noon | 11.30 | 11.50 | 22.30 | 23.10 |
| Storm at sea | 12.05 | 12.65 | 19.65 | 20.30 |
| Clear night | 16.40 | 16.75 | 25.45 | 25.75 |

The style adds 0.2 to 0.8 ms on High and 0.3 to 1.65 ms on the Ultra preset. The preset itself costs far more than the style.

- Sprinting on High (three runs a place): frame p99 16.8 ms in every style. The browser held 60 frames a second, so this shows no drop, not the top speed.
- Sprinting on the **Ultra preset** through the forest at sunrise: about half of the frames took longer than 25 ms in Cinematic, Vibrant and Ultra Atmosphere, 85 of 240 in Original. On the M5 use High.
- Official High limits, measured with Original: two rested runs passed, GPU p95 11.48 and 11.70 ms, menu 4.77 and 4.81 s; the build before had 11.46 ms and 4.78 s. One run straight after ten minutes of load failed on the menu, 5.61 s with a limit of 5.5 s. The reserve is small.
- RTX 5060: only the numbers of the research, not repeated here and older than these repairs. Its 1 % low swings between 54.6 and 82.0 frames a second, in Original too (54.9), so two runs are not enough to say that the style causes the drop. The [Windows playtest](../WINDOWS-PLAYTEST.md) asks for it.

## Limits

- On Low and Medium there are no light shafts, contact shadows or colour grading; sky, sea, fresh water, leaves and ground still change.
- The clouds are layers of a picture, not a volume.
- Shallow sea has the turquoise of Vibrant Survival, as in the research.

## The research branch

`research/antigravity-v020-shader-overhaul` was removed from GitHub on 2026-12-25 at Roman's request; it had no local copy. Checked before: its last commit `e46fe536` is part of the development branch, no commit or file existed only there, the settings suite (15 checks, four profiles) and the check of the published build passed on `114ea98a`. The commits `c35214c9`, `39ceac3d` and `e46fe536` keep their authors and texts.
