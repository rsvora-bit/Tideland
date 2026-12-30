# Survey, notebook, radio and tracks

| Thing | What it does | Made at |
| --- | --- | --- |
| Prospecting kit | Click and stand still for 2.6 s: the nearest deposit of each ore within 170 m, its distance to five metres and its direction | workbench 1, Field workshop |
| Portable radio | Ship, supply plane, raids and storms. In the backpack it speaks up when something begins | workbench 2, Advanced fabrication |
| Field notebook | Keeps animals looked at, fish caught and up to 40 deposits. In the hand it reads tracks: whose, how old, which way | by hand |

- **Only knowledge.** The kit reads the ore that is there; it adds none and changes no yield. Ore bodies in cliffs show veins on the surface (`src/rendering/nature/oreSeams.ts`).
- **Tracks** (`src/rendering/TrackMarks.ts`): prints of animals and horses in snow, mud and wet sand. One mesh with 320 places used in turn, one draw; they last five minutes in dry, still weather, less in rain, snowfall and thaw. They are not saved.
- **Save:** optional `progression.notebook`, checked on load.

Rules: `src/survival/fieldwork.ts`. In the game: `src/app/FieldService.ts`, `src/ui/notebookPanel.ts`. Checks: `tests/unit/gameplay/fieldwork.test.ts`, `tests/unit/rendering/track-marks.test.ts`, `scripts/qa/world/field-v22-qa.mjs`.
