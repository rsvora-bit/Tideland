# Marked cargo, errands and life at the Outpost

- **Plates on crates** (`src/survival/cargoMarks.ts`): machine parts, electronics, metals, building materials or arms, the origin and a number that stays with the crate. The plate is read from what lies inside, so it never lies and never changes the loot. All plates are one instanced draw.
- **Errands** (`src/survival/missions.ts`): the farmer, the fisher and the quartermaster each ask for one thing at a time: goods, a fish, a trophy, a crate or a visit. After each errand, finished or given up, that trader has none for 40 minutes of play. **Rewards are 12 to 22 scrap; they are new in the economy; approved by Roman as they are on 2026-12-31.** All of them are in `MISSION_TABLE`.
- **People:** traders and guards speak by weather, hour and what happened (`src/survival/outpostTalk.ts`), and move about at their places.
- **Save:** optional `progression.missions`, checked on load.

Checks: `tests/unit/gameplay/missions.test.ts`, `scripts/qa/world/errands-v22-qa.mjs`.
