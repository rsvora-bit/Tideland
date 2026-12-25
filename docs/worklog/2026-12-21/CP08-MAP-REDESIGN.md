# CP08 diagnostic closeout and M-key map redesign

Date: 2026-12-21 (Windows, RTX 5060)
Starting candidate: `6a0c1b64569630e33ba1a4b92cd8240f905f3468`
Branch at start: `dev/v0.19.0-player-experience`

## CP08 disposition

CP08 is closed as a diagnostic checkpoint only. The owner deferred release while visual improvements are developed. Full Release QA was not dispatched because `gh` CLI is unavailable in this environment. No release, tag, main or Pages operation was performed.

A six-cycle Test World open/exit soak ran in headed Chrome with the real NVIDIA RTX 5060 through ANGLE/D3D11. Across the final three post-teardown menu samples, renderer counts were stable at 501 geometries, 67 textures and 108 programs. Shared texture cache counts were stable at 63 live textures, 158 references and five data-cache entries. Cumulative creates (276) minus disposals (213) equals 63 live textures. Save-slot localStorage was unchanged and no page or console errors were captured. This supports stable reuse/retention through the tested cycles, but renderer counters are not direct VRAM allocation measurements.

The existing CP08-only candidate sample remains diagnostic. It used VSync on and 1280×720. Its RAF cadence was near 165 Hz, with 32 valid WebGL timer samples at p50 3.965 ms and p95 5.099 ms. No matched baseline for this exact candidate/protocol was available, so no performance delta is claimed.

## Map redesign

The previous `M` map used a 768×768 logical canvas stretched to a rectangular CSS box. Before captures measured 694.6×474.4 CSS pixels at 1280×720 and 1325×676 at 1920×1080. The map now has a square viewport and preserves the existing world-to-map and map-to-world projection.

The chart adds bathymetric color bands, terrain hillshade and sampled elevation contours, a stronger shoreline edge, outlined/dashed route lines and higher-contrast POI/recycler marks and labels. It retains all current world data and dynamic player, waypoint, event, signal and lost-pack markers. Zoom reports its current level, wheel zoom is cursor-anchored, panning is clamped to the chart, a live distance scale updates on zoom/resize, and a clear-waypoint button is available. The map remains north-up. No world generation, save schema or gameplay balance changed.

The contour pass samples the existing map-height raster at 128×128 points. It does not add terrain queries. This adds a 64 KiB height buffer, cleared on disposal. Base map rendering remains deferred/idle-sliced until the map is opened.

## Validation

- Targeted unit tests: `tests/unit/ui/island-map-lazy.test.ts` and `tests/unit/ui/island-map-language.test.ts`, 5/5 passed. Coverage includes deferred build, disposal, coordinate round-trip, bounded pan and English/Czech copy.
- TypeScript: `node_modules/.bin/tsc --noEmit`, passed.
- Production build: `npm run build`, passed. Existing Vite warning remains for the large application JS chunk (>500 kB).
- Headed Chrome browser QA on actual RTX 5060 / ANGLE-D3D11: 16/16 checks passed across 1280×720 and 1920×1080. Both map canvases remained square and in viewport. Chart click/set waypoint, wheel zoom, drag-pan coordinate shift, clear-waypoint control and clean console were verified at both sizes.
- `git diff --check`, passed.

Actual before/after game screenshots and QA JSON are kept outside Git under ignored `test-results/map-redesign/`:

- `before/map-1280x720.png`, `before/map-1920x1080.png`
- `after/map-1280x720.png`, `after/map-1920x1080.png`
- `after/map-waypoint-zoom-1280x720.png`, `after/map-waypoint-zoom-1920x1080.png`
- `after/qa-summary.json`

Full Release QA, Apple M5 review, a matched performance comparison and release approval remain pending.
