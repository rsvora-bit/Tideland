# CP01-B visual parity — `4ac3d3e` vs `7696a79` (2026-12-18)

**Status:** technical comparison complete; **owner visual approval pending** (Roman).

- **Baseline:** `4ac3d3e9258bc63373d729db03256e593f1248e9` (CP00/CP01-A, before CP01-B), QA build.
- **Candidate:** `7696a79f426e5b03352bce38933f017513889ab5` (CP01-B + validation fixes), QA build.
- **Conditions (both):** MacBook Air Apple M5 on AC power, Google Chrome 159.0.8154.59 headed with ANGLE Metal, 1280×720, DPR 1, vsync off, High preset, English UI, seed `731942`, Testing Mode `day` (10:00) and `weather:clear`, simulation paused (`setCapturePaused(true)`) during each capture, identical teleport/look-at poses; menu with `menuMotion=false`.
- **Tooling:** `cp01b-probe.mjs` (capture) and `visual-diff.mjs` (`sharp`; AE = pixels whose maximum channel delta exceeds 8/255; RMSE normalized 0–1). The scripts and all images are kept in git-ignored `test-results/` (`test-results/cp01b-visual/{shots,diff,review}`); metrics are in [`manifest.json`](manifest.json).
- **Noise floor:** the same build captured in two independent sessions (run 1 vs run 2) to measure run-to-run variation (wind-animated grass/foliage, HUD toasts).

| Pair | A/B AE % | A/B RMSE | Same-build noise AE % (baseline / candidate) | Assessment |
| --- | ---: | ---: | --- | --- |
| Main menu backdrop | 0.001 | 0.00024 | 0.571 / 0.040 | Identical within noise |
| Spawn, rock viewmodel | 1.323 | 0.0165 | 1.703 / 2.284 | Within noise (grass wind, toast) |
| Spawn, hatchet viewmodel | 2.127 | 0.0118 | 1.670 / 2.219 | Within noise (grass wind) |
| Stone outcrop (`stone-1500`) | 2.504 | 0.0121 | not measured | Differences only in wind-animated grass/trees; stone and hatchet materials unchanged on inspection |
| Forest | 6.004 | 0.0218 | 9.657 / 9.532 | Below noise |
| Coast | 0.444 | 0.0049 | 0.476 / 0.480 | Within noise |
| Workbench station | 4.503 | 0.0199 | 5.982 / 6.005 | Below noise |
| Island map (`M`) | 0.000 | 0 | 0 / 0 | Identical (after the English hint fix in `7696a79`) |
| Development Island — rock zone | 0.040 | 0.0017 | 0.077 / 0.127 | Within noise |
| Development Island — construction zone | 0.271 | 0.0054 | 0.551 / 0.692 | Within noise |

## Findings

- The first A/B (candidate `3e6b42e`) showed the only deterministic difference on the map: the English footer read `M MAPA · ESC ZAVŘÍT`. Cause: `ad2df6b` replaced the English `controlsHint` with the Czech string. Fixed in `7696a79` with a regression test; the map is now pixel-identical to the baseline.
- No missing or black textures and no WebGL errors in either build; the candidate console has no new warnings compared with the baseline (details in the validation report, section 3).
- The nearest metal-ore node (`kind: metal`) was not captured; the outcrop pair uses the nearest `stone` node. Ore material parity is covered by the Development Island rock zone and material shards.

Not covered: Windows RTX 5060 (not measured; planned for CP08), other presets/resolutions, night/rain/storm lighting.
