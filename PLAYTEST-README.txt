Tideland local playtest entry point

Start the current unambiguous development candidate with spoustec.bat.
The launcher fetches origin, selects the highest unique origin/dev/vX.Y.Z-* branch,
checks for local source changes, switches to that commit, installs dependencies
with npm ci when needed, then serves the game at http://localhost:5174.

If the newest version has more than one matching dev branch, or if any local
source changes exist, the launcher stops without switching. Keep benchmark
exports, screenshots, and notes under playtest-evidence so they remain with this
playtest folder and do not get mistaken for source modifications.

Suggested evidence names include the exact commit SHA, resolution, preset,
seed, VSync/FPS-limit state, renderer, run number, and capture time.