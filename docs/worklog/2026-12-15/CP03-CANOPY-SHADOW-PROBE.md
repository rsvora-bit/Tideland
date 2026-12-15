# CP03 canopy shadow probe

Status: **locally observed; no renderer change made**.

## Exact run

- Build commit: `491a1eab5fbfd7d71311e66bc7155e8032fb2337` (documentation-only commits on top of source commit `a61afb9d77ea222a9d31ebc65e3817c88b94edd4`).
- Hardware: Apple M5 MacBook Air; headed Chrome 159; WebGL renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M5, Unspecified Version)`.
- Seed 731942, Ultra, 1280×720, DPR 1, FOV 90, clear weather, 13:00, same camera transform, 562 visible trees in both captures.
- Browser console/page errors: 0.
- Evidence JSON and screenshots are kept outside Git at `/tmp/tideland-cp03-canopy-on-off/` (`shadow-toggle.json`, `shadows-off.png`, `shadows-on.png`).

## Findings

`Environment.setQuality()` sets `Oak canopy`, `Pine canopy` and `Oak canopy masses` to cast shadows at Ultra. At world revision 6, the initial generated crown path otherwise disables crown shadows; authored generated-tree batches also start with `castShadow=false`. This is a quality-dependent behavior already in the candidate, not a newly introduced global change.

The paired captures show visible tree shadows on the ground with global shadows enabled. The disabled capture has no such shadows. Canopy flags are true in both records; this probe toggled the global shadow setting, so it does not isolate canopy-only shadows or establish whether the shadow silhouette is visually faithful. The capture windows were unequal (8 versus 65 GPU samples), and draw/triangle snapshots differed; those counters and GPU timings are **not a valid performance comparison**. No FPS or GPU-cost conclusion is made.

The previous High-versus-Ultra probe also changed visible tree count and LOD selection, so it cannot isolate shadow cost. Both probes had zero browser errors.

## Decision / remaining work

No source change is justified by these captures. Do not globally enable canopy shadows based on this probe. A faithful shadow-only canopy prototype needs a dedicated matched capture path and explicit evaluation of alpha coverage, shadow map cost and disposal. Existing vertex-colored generated foliage removes UVs in its batching path, so reusing its visible mesh as an alpha-tested depth material is not currently supported by the evidence gathered here.
