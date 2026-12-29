# Provenance of the v0.21 models, icons and sounds

Original work made by scripts for Tideland (Claude Code, December 2026, Blender on macOS). No external models, pictures, textures or recordings were downloaded or traced.

| Pack | Script |
| --- | --- |
| `models-v21/items_v21`: 15 items (salvaged axe and icepick, chainsaw, jackhammer, field pack, syringe, pills, three teas, fuse, blue and red card, sewing kit, workshop drawing) | `tools/world-art/build_items_v21.py` |
| `models-v21/stations_v21`: electric furnace, mixing table, gear locker | the same script |
| `models-v21/held_v21`: the four tools in the hand, on the approved grips of the hatchet, the pickaxe and the shotgun | the same script; both machines are turned past the grip so that the bar and the chisel are seen |
| `icons-v21` and their copies in `public/assets/items` | `tools/world-art/render_icons_v21.py`, `pack-icons.mjs`, `lift-dark-icons.mjs` |
| Sounds of the saw, the hammer, the arc of the furnace and the locker | synthesised in `src/audio/synth.ts` |

    blender -b --factory-startup -P tools/world-art/build_items_v21.py -- <rawDir> items_v21,stations_v21,held_v21
    node tools/world-art/pack-glb.mjs <outDir> <rawDir>/*.glb      then copy to assets-qa/env-art/models-v21 and public/assets/world-art/models-v21

Everything else a player holds shows its ground model (`src/rendering/envArt/heldGround.ts`).

The small oil rig has no model file: `src/rendering/sea/RigWorks.ts` builds it from the plan in `src/world/rigPlan.ts`, on the game's own surface library. Its name, signs and layout are original. Its hum is synthesised like the other sounds. The large rig is made the same way from `src/world/largeRigPlan.ts`; its alarm (`rig.alarm`) is synthesised in `src/audio/cues.ts`.

## Cabs of the engines

`models-v21/trains_v21.glb` (four engines) is made by `tools/world-art/build_trains_v21.py`, `models-v21/wagons_v21.glb` (wagons, bogie, goods) by the unchanged `tools/world-art/build_trains_v12.py`. Both are procedural and original; no outside sources. The outside of the engines is that of v0.20. `models-v12/trains_v12.glb` stays in `assets-qa` as the approved earlier version and is no longer shipped.

## Sound and music

Everything added in v0.21 is synthesised in `src/audio/synth.ts` and `src/audio/cues.ts`; the music is composed by `src/audio/music.ts`. No file was added and nothing was downloaded. The recordings of the engines and horns are those of v0.20 (`public/assets/licenses/train-sounds.md`).

## Weapons, parts and armour (stage N)

Original models by script, no brand and no real weapon traced; no downloads.

| Pack | Script |
| --- | --- |
| `models-v21/weapons_v21`: 19 items for the ground and the icons | `tools/world-art/build_weapons_v21.py` |
| `models-v21/held_weapons_v21`: eight weapons in the hand with moving parts, three parts to mount | the same script, on the approved grips of the shotgun and the revolver |
| 19 icons in `icons-v21` and `public/assets/items` | `tools/world-art/render_icons_weapons_v21.py`, `pack-icons.mjs` |
| Shots, magazine, shell, cycling, crank | synthesised in `src/audio/cues.ts` |

Grip in the idle pose, deepest point of the glove inside the model (`check_grips.py`, reference `fieldShotgun` 14.4 mm): crossbow 11.3, pipe 10.5, pump 11.5, repeating rifle 14.9, submachine gun 8.3, hunting rifle 9.4, assault rifle 11.0, pistol 4.7 mm.

## Rigs and laboratories (stage Q)

Original work by script, no downloads. The owner named web pages about another game as a reference for the mood; they were not opened and nothing was copied.

| Part | Source |
| --- | --- |
| `models-v21/rig_props_v21` (14 models) and `models-v21/lab_props_v21` (10 models), 3 LODs each | `tools/world-art/build_ocean_v21.py` |
| Patina, rust, gratings, puddles, glass of the ports, steam, glow of the beacons | shaders in `src/rendering/sea/`, no new texture file |

## Armour and defence of the base (stage O1)

Original work by script, no downloads.

| Part | Source |
| --- | --- |
| Armoured building pieces | geometry in `src/building/armorPlates.ts` on the surfaces of the game, no model file |
| `models-v21/stations_defence_v21`: barricade, trap, turret with a turning head | `tools/world-art/build_defence_v21.py` |
| Three icons in `icons-v21` and `public/assets/items` | `tools/world-art/render_icons_v21.py`, `pack-icons.mjs` |
| Click of the turret that found somebody | synthesised in `src/audio/cues.ts` (`defence.lock`) |

## Fixes from the playtest (stage S)

Original work by script, no downloads.

| Part | Source |
| --- | --- |
| `models-v21/trains_v21`: shorter guide rails of the doors | `tools/world-art/build_trains_v21.py` |
| Rooms, doors, benches and entrance houses of the metro, collars of the tunnels | geometry in `src/rendering/transport/` on the surfaces of the game, no model file |
| Position lights of the laboratories, sparks | shaders and geometry in `src/rendering/sea/labBeacons.ts` and `src/rendering/transport/brakeSparks.ts` |
| Click of the light switch | synthesised in `src/audio/cues.ts` (`device.breaker`) |

## Rigs, switches, shadow and figure (stage R)

Original work by script, no downloads, no reference pictures of other games. The helmet, the face guard and the plate apron are own designs that replace earlier ones; their item ids stay.

| Part | Source |
| --- | --- |
| `models-v21/survivor`, `survivor_shadow`, `islandScavenger` | `tools/world-art/build_survivor_v21.py` (`survivor`, `shadow`, `people`), on the skeleton of `scavenger.py` |
| `models-v21/gear_v21` (three things on the ground) and their icons | the same script (`gear`), `render_icons_weapons_v21.py`, `pack-icons.mjs` |
| Earlier icons of the three things | kept in `assets-qa/env-art/icons-v21-superseded` |
| Earlier people | kept in `models-v4/islandScavenger.glb` |
| Lamps of the stops | geometry in `src/rendering/transport/stopLamps.ts` |

`pack-glb.mjs` now keeps joints, weights, inverse bind matrices and animations.
