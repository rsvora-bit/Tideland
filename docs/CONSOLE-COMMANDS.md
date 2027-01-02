# Console commands

Open and close with **F1** (also F10 or the key above Tab). Escape and the Close button work too. The game runs on behind the console, unless it was already paused. Tab completes a command or value, arrows move through suggestions and history. `help` lists what is allowed now and what needs test mode; `help <command>` shows its values.

## Test mode

| Command | Effect |
|---|---|
| `testmode on` | Saves the world, then turns on god mode and endless stamina. A badge at the lower left marks the mode. |
| `testmode off` | Turns everything off and loads the saved world back. |
| `testmode status` | Shows what is active. |

Nothing is saved between `on` and `off`; everything done in that time is discarded. If the world cannot be saved first, the mode does not start. Closing the page is safe: the save from the start of the mode remains. Temporary worlds (`join test`, `join island`) have no save, so `testmode off` only turns the powers off there.

## Commands that need test mode

| Command | Values |
|---|---|
| `fly` | `on`, `off`; WASD, Space up, Crouch down, Shift fast |
| `god` | `on`, `off` |
| `stamina` | `on`, `off` |
| `craft` | `on`, `off`; every recipe unlocked, crafting, building, upgrades and repairs free. Test mode turns it on by itself; `off` brings the real costs back |
| `time` | `0`–`24`, `dawn`, `day`, `noon`, `evening`, `sunset`, `night` |
| `timespeed` | `0`–`200`; 1 is normal, 0 stops the day |
| `weather` | `clear`, `rain`, `fog`, `storm` |
| `ship` | `call` the cargo ship sets out and docks after 2 minutes, `dock` it is there in 12 seconds, `leave`, `status`; new worlds only |
| `tp`, `teleport` | `spawn`, a biome (`forest`, `meadow`, `marsh`, `coast`, `arid`, `mountain`, `alpine`) or a landmark from `places` |
| `places` | Lists landmarks with their distance |
| `give` | `<item> [1–1000]`, `resources`, `buildkit` |
| `spawn` | `<station>` |
| `heal`, `day`, `night`, `noclip` | No values |
| `clear.drops` | Removes everything lying on the ground |
| `worldart` | `sites`, `enable`, `disable`, `stats`, `go <site>`; only in the temporary test world |

`fly`, `god` and `stamina` without a value switch to the opposite state. `mountain` lands on the nearest ledge, because the rock faces themselves are too steep to stand on.

## Always available

`combatlog [1–60]` (last hits given and taken), `kill` (ends the life, the pack stays), `hud on|off|1|0`, `seed`, `perf 0–3` (nothing, FPS, small panel, telemetry), `help`, `clear`, `history`, `testmode`, `status`, `camdebug on|off`, `fov 60–100`, `join island|test`, `save`, `load`.
