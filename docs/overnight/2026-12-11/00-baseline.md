# 00 — Baseline and instructions

Status: PASS  
Started: 2026-12-11 21:47 CET  
Completed: 2026-12-11 21:50 CET  
Starting SHA: `1747697d5176f6f8d5408b8fd78f2f82917adb40`  
Baseline inspection SHA: `1747697d5176f6f8d5408b8fd78f2f82917adb40`

Tracking report commit: `8aaa698d82dfb45b87f73e262a32d9150c8a8293`.

## Work performed

- Fetched `origin`; confirmed target branch had advanced from local `1bd7b6587253d53079edb3a5fe63c1c64101db93` to the requested `1747697d5176f6f8d5408b8fd78f2f82917adb40`.
- Verified local history was a direct ancestor (`0` local-only, `21` incoming commits) and working tree was clean. Fast-forwarded without discarding changes.
- Read `AGENTS.md`, `README.md`, `docs/WORKFLOW-RULES.md`, `docs/RELEASE-CHECKLIST.md`, `docs/V0.17.0-OVERHAUL-PLAN.md`, `docs/V0.17.0-INTEGRATION-HANDOFF.md`, `docs/V0.17.0-CP28-CP29-CONSOLIDATION.md`, `docs/CP29-KTX2-FOUNDATION.md`, `docs/CP28-LEGACY-ROCK-PARITY.md`, `docs/CP28-ROCK-GEOMETRY.md`, `docs/RENDERING-OVERHAUL.md`, `docs/ASSET-SELECTION.md`, and `docs/ASSET-CATALOG.md`.
- Confirmed public release, tags, main and save paths are outside scope. Kept all auxiliary branches and isolated historic worktrees unchanged.
- Checked live Actions on the requested SHA: CI #230 succeeded (validate, unit/build/metadata, browser world/save, interface, Development Island world/material/rendering); archive was skipped. CP28 integration workflow `48354860531` passed both `CP28 collision` and `CP28 geometry` jobs.
- Queried `qa-fix/v0.17-overnight-ci`; no such branch existed. No changes were imported from other QA branches.
- Confirmed and ran Node 22.21.1/npm 10.9.4 from `/tmp/node-v22.21.1-darwin-arm64`; Chrome 158 is installed. System Node 24/npm 12 are not used for project commands.

## Commands and outcomes

- `git fetch origin` — updated refs; no working-tree edits.
- `git status --short --branch` — initially clean.
- `git merge-base --is-ancestor HEAD origin/dev/v0.17.0-world-overhaul` — PASS.
- `git rev-list --left-right --count HEAD...origin/dev/v0.17.0-world-overhaul` — `0 21`.
- `git merge --ff-only origin/dev/v0.17.0-world-overhaul` — PASS; now exactly at `1747697…`.
- GitHub Actions read-only queries — CI #230 and CP28 integration success as above; no new run started.
- Machine probe — `arm64`, macOS 27.2.1, Chrome 158.0.8127.108; Node22 probe — v22.21.1/npm 10.9.4.
- `npm ci` on the v0.16.0 detached worktree — PASS, 0 vulnerabilities; clean tagged release production build — PASS.
- `npm ci` on the current candidate — PASS, 0 vulnerabilities.

## Changed files

- Added `docs/overnight/2026-12-11/STATUS.md` and this baseline report; other stage reports created as PLANNED placeholders in `8aaa698`.

## Limitations and next step

- Chrome is installed, but actual renderer/backend has not yet been probed in this work session. No GPU claim until the WebGL renderer is checked in-browser.
- CP28/CP29 documentation contains historical snapshots; current implementation and fresh exact-SHA tests take precedence. In particular, CP28 legacy parity is retested after the integration commit, while KTX2 registry remains empty until files are verified.
- Next: make the legacy parity QA script use headed Chrome/Metal without weakening assertions, then run seeds 731942, 314159, and a third deterministic seed if the hardware run fits the window.
