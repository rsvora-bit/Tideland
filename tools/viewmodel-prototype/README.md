# CP03 first-person viewmodel prototype

Status: **prototype, not approved, not active in public builds.** Original Tideland work; no
third-party meshes, textures, animations or game assets.

## Regenerate

```bash
npm run assets:viewmodel-proto                 # GLBs + manifest + Blender previews
npm run assets:viewmodel-proto -- --no-previews
npm run assets:viewmodel-proto -- --report-only  # COMPOSE screen-space report only, no export
```

`build_fp_prototype.py` runs in Blender 5.2 (`--background --factory-startup`; set `BLENDER_BIN` if
Blender is not on the default path) and writes:

| Output | Purpose |
| --- | --- |
| `src/rendering/viewmodel/assets/fp_arms_proto.glb` | skinned arms, 37 deform bones + `GripR`/`GripL` sockets, 5 clips |
| `src/rendering/viewmodel/assets/stone_hatchet_proto.glb` | hatchet authored in `GripR` socket space |
| `src/rendering/viewmodel/assets/viewmodel-proto-manifest.json` | triangles, bytes, clip durations, contact time, provenance, assumptions |
| `test-results/cp03-viewmodel/blender/` (ignored) | `.blend` working file and workbench previews |

The hatchet GLB and the manifest are byte-identical between runs. The arms GLB has the same JSON
and the same size, but skinned vertex positions differ by up to about 1e-4 m between runs. The
likely cause is float accumulation in Blender's export. It has no visible effect.

## Authoring conventions

- Camera at the origin looking along Blender +Y (glTF −Z), Z up, vertical FOV 50° (the game's
  default `viewmodelFov`).
- Canonical hand frame: wrist at the origin, +Y towards the knuckles, +Z thumb/up, −X palm.
- **Socket space:** glTF bone nodes keep Blender bone axes (node world = C · M_bone; checked against
  the exported `GripR`). Tools are therefore authored in bone-local space (+Y up the handle, +Z
  towards the edge) and exported **without** the Y-up conversion. At runtime they hang under the
  socket node with an identity transform. Exporting a tool with `export_yup=True` rotates it a
  second time. `tests/unit/player/viewmodel-rig.test.ts` guards against that.
- Pose rotations are written about rest-frame camera axes (pitch X, roll Y = view axis, yaw Z). In
  first person, pitch only foreshortens, so the chop reads as a diagonal roll about the view axis.
- Clips are sampled at 60 fps. `swing` ends at contact. `swing + impact + recovery` (0.617 s) fits
  inside the existing 0.62 s gather cooldown.

## Runtime (visual only)

- `ViewmodelAnimator`: a pure state machine (hidden → equip → idle ⇄ swing → impact|recovery → idle,
  and unequip). Gameplay never reads it.
- `ViewmodelRig`: GLTFLoader, `TL_*` slots → runtime materials (glove/sleeve colours, the legacy
  hatchet `woodMaterial` for the handle, and a flat-shaded flint material that multiplies the GLB
  per-facet `COLOR_0` tone), mixer driven by explicit clip times, a ~0.06 s crossfade, dispose of
  geometry/skeleton/materials/mixer cache, and a QA freeze pose. The shared boulder
  `stoneMaterial` is not used on the hatchet: at viewmodel distance its albedo read as fabric and
  its normal map as noise (CP03-b).
- `HeldItem.setOverlay()`: inert unless attached. When the overlay supports the active item, the
  procedural hand is hidden. `hit()`, `impact()` and the equip/unequip calls are forwarded, and the
  procedural walk/look/sprint/crouch layer is passed through. The overlay draws in the existing
  depth-cleared viewmodel pass, with the same camera, FOV setting and lights.
- QA only: `__TIDELAND.viewmodelPrototypeForTest(true|false)`,
  `viewmodelPrototypePoseForTest(clip, time)` and `viewmodelDiagnosticsForTest()`. The rig is reached
  through a dynamic import behind the DEV/QA constant. `vite.config.ts` stubs the module in
  ordinary production builds, so neither code nor GLBs are emitted there.

## Key poses and composition (CP03-b)

The hatchet key poses (`WINDUP`, `CONTACT`, `REBOUND`, `SETTLE`) are solved, not hand-tuned:
`solve_pose.py` runs inside Blender on the generated working file and searches the root offset and
right-arm rotations so that screen-space points (blade edge, head, fist, handle butt, wrist) land on
pixel targets at vertical FOV 50 / 1280×720. Extra terms keep the broad face of the blade towards
the camera and the handle in the screen plane, so contact reads as a chop and not as a stab. The
solved values are written into `arm_pose(...)` calls in the generator. `--report-only` prints the
resulting `COMPOSE` lines for FOV 40/50/75 without exporting, and the in-game probe then checks
the result at viewmodelFov 40/50/75.

## In-game probe

```bash
VITE_TIDELAND_QA=1 npm run build
node scripts/qa-server.mjs --mode=vite --port=4187 -- node tools/viewmodel-prototype/cp03-probe.mjs --url=http://127.0.0.1:4187/ --out=test-results/cp03-viewmodel
```

The probe runs headed Chrome with ANGLE Metal by default: seed 731942, Testing Mode, day and clear
weather. It captures:

- legacy vs. prototype views;
- every clip at fixed times;
- a real `gather()` swing on a tree;
- tree proximity;
- `viewmodelFov` 40 and 75;
- night lighting;
- three attach/detach memory cycles.

## Plan for the remaining tools (not implemented)

Budgets follow the v0.19 plan: arms ≤ 12k triangles, each tool ≤ 3k, no new textures, shared
material families only. Each tool needs a socket-space GLB, a clip set prefixed by the tool id, and
a manifest entry. It is enabled per item through `ViewmodelOverlay.supports()`.

| Tool | Grip / sockets | Clips beyond idle/equip | Notes and risks |
| --- | --- | --- | --- |
| Rock | `GripR`, palm-up power grip, no handle | `throw_windup`, `throw_release`, `knap` | throw timing must follow the existing projectile spawn; fingers wrap a sphere, not a cylinder |
| Torch | `GripR`, handle low; flame at a `FX_Flame` child socket | `wave`, `raise` (light check) | reuse the existing flame shader/light; the flame must stay out of the depth-cleared overlay sorting issues |
| Pickaxe | two-handed: `GripR` lower, `GripL` upper | `swing_overhead`, `impact_ore`, `recovery` | needs left-arm IK or authored two-hand poses; longer lever means more clipping risk at FOV 75 |
| Hammer (building) | `GripR`, shorter choke | `tap`, `place_confirm` | reacts to the build/upgrade hit and must not imply damage |
| Building plan | `GripL` sheet + `GripR` pencil/pointer | `raise_plan`, `point` | mostly static; must not cover the placement ghost; low-motion option |
| Bow | `GripL` riser, `GripR` string socket `Nock` | `draw` (driven by `bowDraw` 0–1), `release`, `nock` | string must deform (two string bones); draw is continuous, not a one-shot clip |
| Spear | two-handed: `GripR` rear, `GripL` front | `thrust`, `throw_windup`, `throw_release` | long tool reaches near the camera plane at wide FOV; throw shares the projectile timing with the rock |

Assumptions to confirm with the owner and with the pending Gemini CP03 research:

- an art direction of stylised low-poly hands in a full-finger leather work glove with a long
  gauntlet (CP03-b; no bare skin, so no skin-tone decision yet);
- a power grip with the thumb wrapped over the index finger;
- the left arm lowered out of view for one-handed tools;
- the exact clip names and the timing split.
