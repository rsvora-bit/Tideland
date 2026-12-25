# Hand-over for Antigravity: prototypes and looking in the game

Read [AGENTS.md](../../AGENTS.md), the [main plan](../V0.20.0-WORLD-SURVIVAL-OVERHAUL-PLAN.md), stage 5, and the [QA plan](QA-PLAN.md).

- **Prototypes** live in one separate branch over the released v0.19.0. Roman approves its name first. Nothing is merged from there directly: Claude puts approved parts into the development branch.
- Every effect has its own switch, off by default.
- You do not change `src/building`, `src/survival`, `src/crafting`, `src/items`, `src/save`, `src/ui`, saves or models of Codex.

| WP | Task | Hand over |
| --- | --- | --- |
| A01 | **Save first.** Join the post passes into one; find what the dense forest costs (28 to 29 ms GPU p95 on the M5 in v0.19); draw the sky after the ground (G11) | time before and after on the same route, same pictures |
| A02 | Sky reflection for metal, wet stone and glass, changing with time and weather | material samples at noon, dusk, night, rain; under 0.3 ms GPU p95 |
| A03 | Water: surf, foam, depth, light under water. Weather: snow on surfaces, transitions | four fixed coast cameras, video of each transition |
| A04 | Dark interiors with light through windows; smoke through the flue; wind by plant size | closed hut at noon, forest while running |
| A05 | River and lake, only on the Development Island: swimming, drinking, sound, map | film and a list of what a new world would need |
| A06 | Look at each batch of Codex: hand, ground, placed, slot; day, night, rain, snow; High and Low | a picture of all forms side by side, list of faults with ItemId |

## Rules for numbers

- Measure alone, nothing else running, after warming up; three runs, median. Same route, same version of the protocol.
- GPU time from the timer query, never from the frame rate. Mac M5 and Windows RTX 5060 in separate tables.
- Software drawing (SwiftShader) is not a hardware result.
- No budget is relaxed. An effect that does not fit is reported, not hidden behind a lower setting.

Report: `docs/worklog/<date>/ANTIGRAVITY-<WP>.md` with commit, computer, settings, numbers with their files, pictures, open faults.
