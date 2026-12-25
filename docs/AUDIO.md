# Sound of Tideland

Every sound except the train engines and horns is synthesised by the game itself from the recipes in `src/audio/cues.ts` and `src/audio/synth.ts`; those sounds carry the licence of this repository.

**Train engines and horns are real recordings**, all released under CC0 by their authors: seven loops in `public/assets/audio/trains/`, cut by `tools/audio/build-train-sounds.mjs`. Authors, addresses, licences and checksums are in [train-sounds.md](../public/assets/licenses/train-sounds.md). The synthetic versions were rejected by the owner and removed.

## Audit for v0.19

What was in the game before the last playtest hotfix, and what it has now.

| Area | Before | Now |
| --- | --- | --- |
| Stone and ore | One short noise per tool | Strike, ring of the material and chips that fall; ore rings, stone does not. Six variations each |
| Trees | Thud, one fall sound | Chop with splinters, fall unchanged, creaking branches in wind |
| Footsteps | Sand, grass, forest, rock, wood | Also mud (marsh, soaked ground), shallow water, snow, stone and metal floors. Seven variations each |
| Movement | Landing | Jump, swimming strokes |
| Water | Surf loop | Single waves near the shore, splashes, drinking, filling, drops into rain collectors |
| Weather | Wind and rain loops | Gusts, thunder in three distances that arrives after the light |
| Fire | Fire, furnace, torch loops | Unchanged |
| Building | One sound for everything | Build, repair, upgrade and demolish differ |
| Inventory and crafting | Click | Opening the bag or a crate, moving, equipping, crafting |
| Thrown items | – | Throw, and a landing by material |
| Animals | Wolf, boar, deer, scavenger; bear used the wolf and goat the deer | Eight species with their own voice; hares only drum with their feet |
| Birds | Silent | Gull, tit, robin, finch, raven, buzzard, owl |
| Night | Silent | Crickets, frogs in the marsh, owls, distant wolves and foxes |
| Loudness | Up to 20 dB apart by accident | Every sound has an intended level (`LEVELS` in `cues.ts`), checked by a unit test |

## Rules

- **An animal or bird is heard only where one is.** Voices are played at the position of a living actor (`src/audio/worldAudio.ts`) or a visible bird (`src/world/birdLife.ts`).
- **Silence is part of it.** After an unprovoked animal voice the others wait 9 to 26 seconds, the same animal at least 45. Birds take turns: seconds apart at dawn, longer at noon, and they stop in a storm.
- **Place matters.** Sounds are panned and get quieter with distance. Terrain between the listener and the source muffles them. Rain makes animals rarer and quieter.
- **Volumes.** Settings › Sound has master, music, effects, ambience, nature (birds, insects, branches, waves) and animals.
- **Nothing is left behind.** Leaving a world stops its voices and loops. `scripts/qa/world/living-nature-qa.mjs` checks for zero.

## Catalogue

Loudness is the loudest tenth of a second at the reference distance of the sound, after a high-pass that stands for the ear's weakness in the bass. Rebuild the table with `node scripts/audio-catalog.mjs --write`.

<!-- catalog:start -->
| Sound | Bus | Variations | Length | Loudness | Heard to |
| --- | --- | ---: | ---: | ---: | ---: |
| `foley.step.sand` | sfx | 7 | 0.25 s | -43 dB | 24 m |
| `foley.step.grass` | sfx | 7 | 0.22 s | -43 dB | 24 m |
| `foley.step.forest` | sfx | 7 | 0.27 s | -43 dB | 24 m |
| `foley.step.rock` | sfx | 7 | 0.18 s | -41 dB | 24 m |
| `foley.step.wood` | sfx | 7 | 0.22 s | -40 dB | 24 m |
| `foley.step.mud` | sfx | 7 | 0.35 s | -39 dB | 24 m |
| `foley.step.water` | sfx | 7 | 0.47 s | -36 dB | 24 m |
| `foley.step.snow` | sfx | 7 | 0.29 s | -41 dB | 24 m |
| `foley.step.stone` | sfx | 7 | 0.18 s | -41 dB | 24 m |
| `foley.step.metal` | sfx | 7 | 0.37 s | -39 dB | 24 m |
| `foley.jump` | sfx | 5 | 0.22 s | -42 dB | 18 m |
| `foley.swim` | sfx | 6 | 0.85 s | -35 dB | 24 m |
| `foley.land` | sfx | 4 | 0.30 s | -34 dB | 24 m |
| `impact.wood.hand` | sfx | 6 | 0.42 s | -32 dB | 52 m |
| `impact.wood.axe` | sfx | 6 | 0.42 s | -29 dB | 52 m |
| `impact.wood.pick` | sfx | 6 | 0.42 s | -29 dB | 52 m |
| `impact.stone.hand` | sfx | 6 | 0.50 s | -32 dB | 54 m |
| `impact.stone.axe` | sfx | 6 | 0.50 s | -29 dB | 54 m |
| `impact.stone.pick` | sfx | 6 | 0.50 s | -29 dB | 54 m |
| `impact.metal.hand` | sfx | 6 | 0.62 s | -31 dB | 54 m |
| `impact.metal.axe` | sfx | 6 | 0.62 s | -28 dB | 54 m |
| `impact.metal.pick` | sfx | 6 | 0.62 s | -28 dB | 54 m |
| `impact.weakspot.soft` | sfx | 2 | 0.12 s | -35 dB | 48 m |
| `impact.weakspot.hard` | sfx | 2 | 0.12 s | -35 dB | 48 m |
| `impact.weakspot.move` | sfx | 4 | 0.20 s | -37 dB | 24 m |
| `foley.throw` | sfx | 5 | 0.24 s | -37 dB | 20 m |
| `foley.drop.stone` | sfx | 6 | 0.24 s | -34 dB | 40 m |
| `foley.drop.wood` | sfx | 6 | 0.26 s | -35 dB | 36 m |
| `foley.drop.metal` | sfx | 6 | 0.42 s | -34 dB | 40 m |
| `foley.drop.soft` | sfx | 5 | 0.20 s | -38 dB | 22 m |
| `foley.barrel.break` | sfx | 5 | 0.95 s | -27 dB | 60 m |
| `foley.water.enter` | sfx | 4 | 1.05 s | -29 dB | 46 m |
| `foley.water.dive` | sfx | 4 | 1.10 s | -33 dB | 20 m |
| `foley.water.surface` | sfx | 4 | 1.15 s | -32 dB | 20 m |
| `foley.water.stroke` | sfx | 5 | 0.90 s | -38 dB | 18 m |
| `foley.body.stir` | sfx | 4 | 0.95 s | -38 dB | 14 m |
| `foley.splash` | sfx | 5 | 0.60 s | -31 dB | 46 m |
| `weather.thunder.near` | weather | 3 | 5.60 s | -18 dB | 400 m |
| `weather.thunder.mid` | weather | 3 | 6.40 s | -22 dB | 400 m |
| `weather.thunder.far` | weather | 3 | 7.40 s | -27 dB | 400 m |
| `weather.drip` | weather | 7 | 0.22 s | -41 dB | 16 m |
| `foley.drink` | sfx | 4 | 1.05 s | -35 dB | 42 m |
| `foley.fill` | sfx | 3 | 1.20 s | -35 dB | 42 m |
| `impact.tree.fall` | sfx | 3 | 1.35 s | -23 dB | 90 m |
| `weapon.revolver` | sfx | 3 | 0.20 s | -21 dB | 140 m |
| `weapon.shotgun` | sfx | 3 | 0.24 s | -22 dB | 160 m |
| `combat.swing` | sfx | 4 | 0.14 s | -42 dB | 24 m |
| `combat.flesh` | sfx | 4 | 0.16 s | -34 dB | 40 m |
| `combat.wood` | sfx | 4 | 0.16 s | -33 dB | 48 m |
| `combat.stone` | sfx | 4 | 0.16 s | -33 dB | 48 m |
| `combat.reload` | sfx | 2 | 0.20 s | -37 dB | 16 m |
| `combat.bow` | sfx | 4 | 0.18 s | -34 dB | 30 m |
| `foley.pickup` | ui | 3 | 0.17 s | -35 dB | – |
| `foley.build` | sfx | 4 | 0.30 s | -31 dB | 40 m |
| `foley.door` | sfx | 3 | 0.30 s | -34 dB | 32 m |
| `foley.torch.light` | sfx | 3 | 0.75 s | -34 dB | 42 m |
| `foley.torch.out` | sfx | 3 | 0.34 s | -38 dB | 42 m |
| `foley.eat` | ui | 3 | 0.17 s | -38 dB | – |
| `foley.wood` | sfx | 4 | 0.13 s | -38 dB | 42 m |
| `foley.stone` | sfx | 4 | 0.13 s | -38 dB | 42 m |
| `ui.click` | ui | 2 | 0.17 s | -37 dB | – |
| `ui.error` | ui | 1 | 0.17 s | -37 dB | – |
| `ui.alarm` | ui | 1 | 0.48 s | -29 dB | – |
| `foley.repair` | sfx | 5 | 0.62 s | -31 dB | 40 m |
| `foley.demolish` | sfx | 5 | 0.95 s | -27 dB | 60 m |
| `foley.upgrade` | sfx | 4 | 0.80 s | -31 dB | 44 m |
| `foley.craft` | ui | 5 | 0.70 s | -37 dB | – |
| `foley.item.move` | ui | 6 | 0.12 s | -43 dB | – |
| `foley.equip` | ui | 5 | 0.24 s | -41 dB | – |
| `foley.bag` | ui | 4 | 0.34 s | -40 dB | – |
| `foley.reel` | sfx | 4 | 0.20 s | -42 dB | 14 m |
| `foley.fish.bite` | sfx | 4 | 0.42 s | -34 dB | 40 m |
| `foley.line.snap` | sfx | 3 | 0.30 s | -34 dB | 42 m |
| `train.bell` | sfx | 2 | 0.70 s | -30 dB | 90 m |
| `train.lever` | sfx | 4 | 0.20 s | -36 dB | 18 m |
| `train.points` | sfx | 4 | 0.80 s | -30 dB | 46 m |
| `train.stop` | sfx | 4 | 1.30 s | -29 dB | 60 m |
| `foley.pour` | sfx | 4 | 1.40 s | -35 dB | 18 m |
| `foley.crate` | sfx | 4 | 0.60 s | -35 dB | 26 m |
| `bird.gull.call` | nature | 8 | 1.05 s | -27 dB | 150 m |
| `bird.tit.song` | nature | 6 | 1.40 s | -32 dB | 70 m |
| `bird.robin.song` | nature | 6 | 1.56 s | -31 dB | 70 m |
| `bird.finch.song` | nature | 6 | 1.77 s | -32 dB | 70 m |
| `bird.chirp` | nature | 9 | 0.17 s | -36 dB | 46 m |
| `bird.raven.call` | nature | 6 | 1.33 s | -27 dB | 140 m |
| `bird.buzzard.call` | nature | 4 | 1.25 s | -28 dB | 190 m |
| `bird.owl.call` | nature | 4 | 3.34 s | -28 dB | 150 m |
| `bird.flush` | nature | 5 | 0.75 s | -36 dB | 34 m |
| `nature.crickets` | nature | 5 | 3.60 s | -39 dB | 40 m |
| `critter.squirrel.chatter` | nature | 5 | 1.50 s | -35 dB | 42 m |
| `critter.crab.scuttle` | nature | 6 | 0.85 s | -42 dB | 16 m |
| `critter.crab.dig` | nature | 4 | 1.10 s | -41 dB | 16 m |
| `critter.frog.croak` | nature | 6 | 0.80 s | -35 dB | 42 m |
| `critter.frog.plop` | nature | 5 | 0.45 s | -38 dB | 24 m |
| `nature.frog` | nature | 5 | 1.30 s | -34 dB | 46 m |
| `nature.creak` | nature | 5 | 1.35 s | -35 dB | 44 m |
| `nature.rustle` | nature | 5 | 1.40 s | -39 dB | 40 m |
| `nature.gust` | nature | 4 | 4.40 s | -31 dB | 70 m |
| `nature.wave` | nature | 5 | 4.20 s | -32 dB | 60 m |
| `wildlife.wolf.growl` | animals | 5 | 1.15 s | -25 dB | 60 m |
| `wildlife.wolf.howl` | animals | 5 | 4.60 s | -23 dB | 240 m |
| `wildlife.boar.grunt` | animals | 6 | 0.75 s | -28 dB | 52 m |
| `wildlife.boar.squeal` | animals | 5 | 0.85 s | -24 dB | 70 m |
| `wildlife.deer.snort` | animals | 5 | 0.40 s | -33 dB | 50 m |
| `wildlife.deer.bark` | animals | 5 | 0.62 s | -25 dB | 130 m |
| `wildlife.goat.bleat` | animals | 5 | 1.20 s | -28 dB | 95 m |
| `wildlife.fox.bark` | animals | 5 | 0.95 s | -27 dB | 115 m |
| `wildlife.fox.scream` | animals | 4 | 1.35 s | -26 dB | 150 m |
| `wildlife.hare.thump` | animals | 5 | 0.40 s | -37 dB | 26 m |
| `wildlife.bear.growl` | animals | 5 | 1.70 s | -22 dB | 95 m |
| `wildlife.bear.huff` | animals | 5 | 0.95 s | -29 dB | 62 m |
| `wildlife.scavenger.whistle` | animals | 4 | 0.62 s | -31 dB | 60 m |

| Loop | Length | Loudness |
| --- | ---: | ---: |
| `wind` | 8 s | -25 dB |
| `surf` | 9 s | -23 dB |
| `rain` | 6 s | -22 dB |
| `foliage` | 7 s | -31 dB |
| `fire` | 5 s | -23 dB |
| `furnace` | 5 s | -19 dB |
| `machine` | 2 s | -31 dB |
| `recycler` | 4 s | -33 dB |
| `torch` | 3 s | -27 dB |
| `stream` | 6 s | -28 dB |
| `rolling` | 4 s | -23 dB |
| `squeal` | 3 s | -23 dB |
| `buzz` | 2 s | -31 dB |
| `deep` | 9 s | -27 dB |
<!-- catalog:end -->
