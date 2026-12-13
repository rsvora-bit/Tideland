# Reversible grass coverage — 2026-12-13

Base: 8878e31314377039bfa787fa738d52d91f2aa988. Branch: dev/chatgpt-grass-coverage.
Windows static vegetation audit reported permanently hidden grass after demolition and retained IDs. Source inspection confirms the former Set never removed IDs and hid matrices without retaining their original positions; overlapping footprints could also miss already-hidden blades.

This isolated patch introduces sparse reference-counted coverage keyed by live footprint and mesh/index. The first owner saves the original matrix; the last owner restores it. Unchanged footprints do not rescan. Foundation synchronization releases deleted foundations and updates moved/rotated footprints; removed stations release their separately namespaced footprints. Existing station creation footprints, grass generation order, density prefixes, physics, IDs, save schema and graphics presets remain unchanged. No spatial batching or LOD changes in this patch.

Five regression tests cover restoration, overlap including the origin, repeated synchronization, footprint rotation/movement, and blades outside the active density prefix. Unit/build/browser execution remains pending. Browser follow-up: build/remove foundations, overlap with a station, remove/consume a station, rotate, teleport/change density and reload isolated save; confirm other coverage remains and originals return. No claim of performance improvement. No main/release changes.
