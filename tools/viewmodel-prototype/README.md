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
| `src/rendering/viewmodel/assets/fp_arms_proto.glb` | skinned arms, 37 deform bones + `GripR`/`GripL` sockets, 10 clips (`hatchet_*`, `pickaxe_*`) |
| `src/rendering/viewmodel/assets/stone_hatchet_proto.glb` | hatchet authored in `GripR` socket space |
| `src/rendering/viewmodel/assets/stone_pickaxe_proto.glb` | one-handed stone pickaxe authored in `GripR` socket space (CP03-B second tool) |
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

## Stone pickaxe (CP03-B second tool)

- Same arms, same `GripR` socket and the same power grip as the hatchet. Like the legacy procedural
  pickaxe, it is one-handed. A two-handed grip with `GripL` stays open.
- Geometry: a 0.53 m haft and a double-ended knapped flint head. The point (+Z, the striking end)
  curves down towards the hand, and the back is short and blunt. It has four lashing wraps and two
  crossing straps, and uses the same `TL_wood`/`TL_stone`/`TL_lashing` slots and `COLOR_0` facet
  tone as the hatchet. That means no new materials and no textures. 456 triangles.
- Clips (`pickaxe_*`, 60 fps):
  - idle 2.0 s loop;
  - equip 20 f;
  - swing 18 f, windup key at 9 f, ending at contact;
  - impact 6 f;
  - recovery 13 f.

  Swing + impact + recovery = 0.617 s, inside the 0.62 s gather cooldown.
- Key poses solved with `solve_pose.py` (`"tool": "pickaxe"`; the "edge" target is the pick
  point):
  - idle sits lower and left of the hatchet idle, so the long head clears the crosshair and most
    of the right-hand HUD;
  - the windup is a steep overhead cock that keeps the head and the fist inside the frame at
    viewmodelFov 40;
  - contact brings the point just under the crosshair, with the head side-on.
- The hatchet clips and the arms mesh are unchanged. The exported `hatchet_*` channels and arm
  vertices are byte-identical to the previous GLB.
- In-game QA: `tools/viewmodel-prototype/cp03-tool-qa.mjs --tool=pickaxe` (formerly
  `cp03-pickaxe-qa.mjs`). It produces the before (legacy) / after (prototype) screenshots and
  checks:
  - FOV 40/50/75, day and night;
  - every clip, slot switch, and gameplay strikes on stone;
  - walk, sprint, crouch, the Alt free-look state, and a strike while strafing;
  - attach/detach leaks and console errors.

## Held rock (CP03-B third tool)

- The first tool without a haft. It uses the same `GripR` socket, but its own finger grip:
  `finger_grip_pose("R", ROCK_GRIP_CENTRE, thumb_scale=0.8)` curls the fingers round a stone
  centred lower in the palm, and the thumb closes less than on a haft. Pose specs carry the grip in
  a private `_grip` key; hatchet and pickaxe keep the default `GRIP_R`.
- Geometry: a lumpy weathered stone (half extents 4.7 × 5.2 × 5.0 cm before the lumps) from an icosphere (subdivision 3)
  with seeded lumps and one flattened striking face. It uses only the `TL_stone` slot with a
  per-face `COLOR_0` tone. 320 triangles, no new materials and no textures.
- Gameplay has no rock throw (the rock is a gather/melee tool with the same 0.62 s cooldown), so
  the clip set is the gather set with a hammer-fist bash:
  - `rock_idle` 2.0 s loop;
  - `rock_equip` 16 f;
  - `rock_swing` 15 f, windup key at 7 f, ending at contact;
  - `rock_impact` 6 f;
  - `rock_recovery` 16 f.

  Swing + impact + recovery = 37 f = 0.617 s.
- Key poses are solved with `solve_pose.py` and the new `"points"` argument. It passes full
  socket-space points (stone centre as `head`, striking face as `edge`) for tools that have no
  straight haft. A `"lo": {"ly": -0.02}` bound keeps the fist at the hafted tools' depth; without
  it the solver pulled the hand about 0.1 m towards the camera.
  - idle: the stone sits in the bottom-right corner between the hotbar and the vitals HUD;
  - windup: the fist is cocked up and back, palm up;
  - contact: the stone face is just below and left of the crosshair.
- The `hatchet_*` and `pickaxe_*` channels are byte-identical to the previous GLB. Arm vertex
  data is byte-identical. The index buffers hold the same triangles with the same winding, in a
  different order from the Blender export.
- In-game QA: `tools/viewmodel-prototype/cp03-tool-qa.mjs --tool=rock`, with the same checks as
  for the pickaxe.

## Hand torch and builder's hammer (CP03-B work tools four and five)

- **Torch:** a wood stick of the haft radius, so the approved power grip closes on it, with a
  fluted, slightly twisted fibre bundle bound by hide wraps.
  - The bundle uses a new `TL_fibre` slot with a per-face `COLOR_0` tone: alternate strands are
    darker and the top is charred. `TL_lashing` stays without vertex colours, because the
    hatchet/pickaxe wraps carry no meaningful tone values.
  - 470 triangles, no textures.
  - The flame is not in the GLB. The runtime puts two billboards with the game's procedural
    `flameMaterial()` at the manifest `fxFlame` socket point and cancels the parent's world
    rotation every frame, so the flame always rises in view space.
- **Builder's hammer:** in game it is crafted from metal and wood, so it has a forged iron head:
  an eye block, a round striking face (+Z) and a split claw curving towards the hand. The head uses
  a new `TL_metal` slot, which is mapped at runtime to the structures' forged-metal surface maps
  (`metalMaterial(..., 702)`, shared textures) and toned per face. It sits on a wood haft with
  hide wraps at the butt and under the head. 392 triangles.
- **Gameplay timing:** both tools only receive `hit()`. Primary use has a 0.5 s cooldown, and
  placing builds has 0.28 s. There is no gather contact, so their clips keep swing + recovery under
  0.5 s:
  - torch swing 12 f + recovery 16 f;
  - hammer swing 11 f + recovery 12 f.

  The impact clip exists for symmetry, but gameplay does not trigger it for these tools.
- **Key poses:**
  - the torch is solved with `solve_pose.py` using `"points"` (flame socket = edge) and the new
    `"upright"` term, which keeps the stick pointing up;
  - the hammer head sits where the hatchet head sits, so it reuses the approved hatchet arcs and
    only the timing is shorter.
- In-game QA: `cp03-tool-qa.mjs --tool=torch|hammer`. These tools use the QA-only bridge hook
  `primaryUseForTest()`, which runs exactly the left-click path, aimed away from resources.
- Joint QA: `cp03-lineup-qa.mjs` covers all five tools. It produces before/after screenshots for
  each tool by day, at contact and by night. It also checks that no new shader programs appear
  when switching between all tools, and that the 8 shared runtime material slots are in place.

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
| Rock | **done as a prototype** on `GripR` with its own finger grip (see above) | `rock_equip/idle/swing/impact/recovery` | gameplay has no rock throw today; `throw_*` and `knap` clips only if that is added |
| Torch | **done as a prototype** on `GripR`; flame at the manifest `fxFlame` socket | `torch_equip/idle/swing/impact/recovery` | flame reuses the procedural shader; a separate "raise to look" clip is not needed by gameplay today |
| Pickaxe | **done as a one-handed prototype** on `GripR` (see above); two-handed `GripL` variant optional | `pickaxe_equip/idle/swing/impact/recovery` | an ore-specific impact (`impact_ore`) is not separate yet; it shares the stone strike |
| Hammer (building) | **done as a prototype** on `GripR` (same choke as the hatchet) | `hammer_equip/idle/swing/impact/recovery` | the tap reuses the approved hatchet arcs; a separate `place_confirm` clip is optional |
| Building plan | `GripL` sheet + `GripR` pencil/pointer | `raise_plan`, `point` | mostly static; must not cover the placement ghost; low-motion option |
| Bow | `GripL` riser, `GripR` string socket `Nock` | `draw` (driven by `bowDraw` 0–1), `release`, `nock` | string must deform (two string bones); draw is continuous, not a one-shot clip |
| Spear | two-handed: `GripR` rear, `GripL` front | `thrust`, `throw_windup`, `throw_release` | long tool reaches near the camera plane at wide FOV; a throw, if gameplay has one, must follow its projectile spawn |

Assumptions to confirm with the owner and with the pending Gemini CP03 research:

- an art direction of stylised low-poly hands in a full-finger leather work glove with a long
  gauntlet (CP03-b; no bare skin, so no skin-tone decision yet);
- a power grip with the thumb wrapped over the index finger;
- the left arm lowered out of view for one-handed tools;
- the exact clip names and the timing split.
