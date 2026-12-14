# Final release cleanup — 2026-12-13

Base: `adc2b6e00da14a369c601efbebf98733554041ac`. Prepare on a separate review branch while CI #329 runs; do not move the tested release-review head or main. No runtime, asset, save, package, tag, release or Pages changes.

- Gemini follow-up: READY WITH WARNINGS, static audit. R-1: explicitly enable the QA bridge in CP28 geometry/collision and legacy parity jobs only. Pages and tagged release remain ordinary builds. R-2: remove transient candidate-only status from public notes and use canonical release/status links. R-3 gallery UX deferred to v0.18.0.
- Windows Codex: READY WITH WARNINGS, RTX 5060 / D3D11 functional check; synthetic generation-4 save, not owner's original. Old exact time-of-day assertion failed; targeted Day/Night passed. Screenshot labeled island was not convincing; no new performance claim. Web findings: duplicate version title, favicon, old links and status. Reuse actual game favicon; derive title from canonical changelog; keep public version from matching semantic tag and GitHub Release data. Existing Pages snapshot refresh remains in place; offline fallback is not current live evidence.
- Keep original normal-world asset and rendering defaults, no unapproved promotion. Owner visual/scope acceptance, real player-save review, final CI and actual public website/Pages validation remain release gates. Do not equate static changes with a successful browser run.

Evidence: [PR audit](https://github.com/rsvora-bit/Tideland/pull/24#issuecomment-7677557018), [Windows review](https://github.com/rsvora-bit/Tideland/pull/24#issuecomment-7677660932), [CI #329](https://github.com/rsvora-bit/Tideland/actions/runs/49138468563).

## Integration follow-up — 2026-12-14

CI #329 completed successfully on its second attempt at 2026-12-13 20:39 UTC, 15/15 jobs on `adc2b6e00da14a369c601efbebf98733554041ac`. The archive verified all 16 historical worlds, two copied v0.14.1 slots and unchanged historical refs. Material shard 1 succeeded on retry. The cleanup branch `fc1224b4ff6b39ad17c2adaa7dd3a8081fed2c1e` changes no gameplay source, public game assets or dependencies.

The release integration adds a dynamic isolated future-version assembly regression, desktop/mobile website smoke and performance-site fixture checks, ordinary production QA-bridge absence check and existing Tech Tree browser QA. These are additional checks, not replacements for the existing matrix. The workflow retains its conservative game-change classification for scripts and CI changes, so release integration runs the full matrix again. No result is claimed until the new run actually succeeds. The public website uses the canonical changelog title and derives publication status from matching tags and published Release metadata; no claim that the next development branch already exists. The original source candidate date is retained; actual publication timing will be verified separately.
