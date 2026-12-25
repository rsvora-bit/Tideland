# Camp extras (X9)

What the postponed ideas of the v0.20 brief became. The rules live in the files named here. Things found on the island (nailed crates, drifting cargo) appear on worlds of revision 12 only (`?world=12` in a test build); everything a player makes works on every island.

| Idea | State | Rule |
| --- | --- | --- |
| Lids of containers | new | Chests, relay caches, large crates, medical cases and sunken chests open their lid; the tool chest slides out its drawers. A chest window starts to show after about 0.3 s, but keys and clicks count at once. An emptied crate stands open and says EMPTY until the player leaves or 20 minutes pass (`rendering/hinged.ts`) |
| Locked crates and a tool | new, relay caches existed | About two of three large crates are nailed shut, always the same ones. They need a pry bar in the pack, wear it by 6 of 120 and hold two rarer things more. Relay caches still need the access card (`survival/containers.ts`) |
| Binoculars | extended | Zoom existed. They now name what they are aimed at, with its distance: places, animals, scavengers, engines, the supply plane and its crate, 8 to 900 m away and not behind a hill. Trees do not hide a name. Markers and the map work as before (`ui/farSight.ts`) |
| Crafting from chests | new | Own unlocked chests within 8 m. The pack pays first, then the nearest chest; one missing material takes nothing. The window shows how much comes from chests. Settings can switch it off (`crafting/stores.ts`) |
| Water wheel | new | Up to 60 W from a river 0.28 to 1 m deep, day and night; steeper water, rain and storm give more. It turns itself across the current. Lakes and the sea give nothing (`survival/waterWheel.ts`) |
| Barrel fire | new | Warms within 4.5 m (a campfire 3.2 m), gives light and cooks |
| Floating debris | new | Up to nine crates and cases on the sea, in water 1.3 to 4.5 m deep near the shore |
| Zip line | new | Two posts 12 to 120 m apart join by themselves when nothing is in the way. It runs downhill or level, up to 13 m/s, brakes at the post; Space lets go. The way is checked before and during the ride (`survival/zipline.ts`, `app/ZipService.ts`) |
| Power for places | done with X8 | [World events](WORLD-EVENTS.md) |
| Map notes, two levels | existed or done with X12 | 24 named markers with icons; levels Surface and Underground |

Also corrected: on worlds of revision 12 no container lies hidden under a raised floor of a building.

## Checks

`scripts/qa/world/camp-extras-qa.mjs <zip|wheel|chest|crate|glass>` plays all of it in the real game. Not measured yet: frame time with many opened chests and cable lines.
