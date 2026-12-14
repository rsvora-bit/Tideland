# Developer Tools 2.0 — initial separation

Development branch: dev/chatgpt-developer-tools; baseline 557728a7478eb1b533f4d48c721e708313fbbaae (combined Codex/ChatGPT/Dot handoff). Keep stabilization CI running independently; do not promote until review and required checks pass.

- F1 retains the existing command registry, autocomplete and testing/save guard from the stabilization branch.
- F3 is a passive compact overlay showing current FPS, average FPS, 1% low and average frame interval from existing telemetry, refreshed at 250 ms, with no pointer interception or new persisted settings. It is not a GPU timing/latency measurement.
- Shift+F3 opens the existing full diagnostic panel and Testing Mode tools, preserving the existing entry and fixture controls. F4 independently opens the existing Look-Dev material/model/rendering dock only in the active isolated Development Island or null-slot Test World with testing enabled and saves locked. Neither tool automatically opens the other. The full panel and F4 can coexist for review; existing responsive layout retained.
- The prior scripts that explicitly opened the old F3 full panel now use Shift+F3; geometry and island QA explicitly open F4 when inspecting candidate controls. Historical archive scripts remain unchanged. Preserve existing assertions and real pointer hit tests.
- Interactive tools block canvas action and wheel callbacks while open; the passive overlay does not. New rebinding rejects reserved developer keys. No asset, generation, save format, release, main or published version changes.
- New browser checks: passive F3 preserves actual lock; ordinary world refuses F4; independent opening/closing of F4 and extended diagnostics. CI and actual hardware validation pending. No local browser pass claimed.
- Remaining: full F1 interaction testing, additional localization and UI polish, dedicated graph/extended telemetry improvements, real matched visual comparison, terrain tiling and culling. No split-screen rendering, GPU timers, or improved performance claims in this package.
