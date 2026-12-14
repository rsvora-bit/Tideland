# ChatGPT takeover — stabilization package

- Baseline: `a3003b75f674de49c4f22640a557847509ccd1b2`, active dev/v0.17.0-world-overhaul; no changes to main, tags, releases, assets or save formats.
- Isolated integration branch: `dev/chatgpt-v0.17-stabilization`. Codex has a local, unpushed fir_tree_01 candidate and camera QA work. Do not overwrite that workspace or assume the candidate is published.
- Package: material dock visibility follows its world availability, F3 and playing screen; tree-fall direction uses both source axes; grass chunk broad phase covers the actual rotated footprint; God Mode suppresses the existing deep-water damage path without changing ordinary damage calculations.
- Added four spatial unit regressions and two browser assertions; full CI is required. No local browser/GPU or unit-test pass is claimed by this commit.
- Deferred: camera timing fix until Codex's local diff is recovered, legacy terminal protection and Developer Tools 2.0, terrain tiling, model promotion, visual acceptance, archive/history and matched hardware validation. Do not change fern RNG consumption without determinism checks.
- Old branches are retained for now; eight previously checked historical refs have no commits unique to the canonical dev branch, eight retain unique QA commits. Recheck ancestry and active use before cleanup; no existing refs have been deleted. Production remains v0.16.0.
