# Overnight development progress

Session date: 2026-12-05 (Europe/Prague)
Repository: `rsvora-bit/Tideland`
Branch: `dev/v0.16.0-interface`
Starting SHA: `1b5ea42c89992dfd28da8d52fc050634b3e2a725`

## Baseline and guardrails

- Working tree was clean at the starting SHA; origin points to `https://github.com/rsvora-bit/Tideland.git`.
- CI #183 for the starting SHA completed with 5/5 successful jobs: validate, interface browser QA, both save/browser QA jobs and archive build/compatibility QA.
- `AGENTS.md`, `README.md`, `docs/ROADMAP-WEB.md`, the release-preservation, branch-audit, design and Checkpoint 21 documents were reviewed.
- Existing public state is unchanged: no main, tag, Release, Pages deployment or player-save mutation is authorized in this session.

## Checkpoint 22 — in progress

### Repository preservation

- Inventory confirmed two active remote branches, 15 semantic-version tags, 13 `archive/branch/*` tags and 12 published GitHub Releases. Releases v0.7.7, v0.7.8 and v0.7.9 do not exist yet.
- Created the full-ref bundle at `outputs/Tideland-archive-refs-2026-12-05.bundle`, outside the repository. `git bundle verify` passed; an isolated mirror restore reproduced all 13 archive refs, and `git fsck --full` passed.
- Bundle SHA-256: `43f4d41d996ca1e9d75d7e739104b693c0ae3e9dccc892505101785320cdf674`.
- The companion manifest in `outputs/` records every original ref name, ref object SHA/type, peeled commit SHA, commits uniquely reachable from that snapshot, and tested restore commands.
- No remote refs were changed or deleted.

### Remaining CP22 work

- Prepare local, source-backed release notes for all 15 versions and three missing-release drafts.
- Build the repeatable historical screenshot capture workflow; only reuse images whose source tag and commit can be verified.
- Refresh README and complete CP22 documentation.
- Create the CP22 local commit after its focused checks.

## Checkpoint 23 — pending

Build the static, GitHub Pages-ready project site under a separate `/Tideland/project/` path, wire last-snapshot data plus build-time GitHub synchronization, add local preview and browser QA. Do not deploy.

## Checkpoint 24 — pending

Inspect existing telemetry before extending it. Add a reproducible five-scene benchmark, safety/isolation and cancellation, documented statistics and definitions, compatible result import/export/history, focused tests and website data integration. Do not claim SwiftShader as hardware performance data.

## Final validation and push

Run the requested final checks after CP22–24. Each checkpoint gets one local commit. Push the series together only after any prior CI has completed and been evaluated. After push, verify the remote SHA and final CI; do not make further source changes in that run.

### CP22 status update

- Completed and independently checked the full-ref bundle and isolated restore: 13/13 archive refs identical; `git fsck --full` clean. Bundle and SHA-256 are recorded above and in the output manifest.
- Prepared 15 local historical Release drafts, including three missing Release drafts, using the corresponding changelog and existing Release records. They are not published.
- Captured 17 real screenshots: a 1920×1080 menu for each of the 15 exact tag builds, plus v0.15.0 gameplay and inventory/crafting. The script verified manifest commits against local tags; zero capture issues. Selected v0.15.0 screens were visually inspected.
- Replaced the README with a source-backed project landing page, actual gameplay/menu captures, public play/archive links, technology, current development status, install instructions and documentation links.
- CP22 report: `docs/CHECKPOINT-22-REPORT.md`. No production source code was changed. Focused metadata integrity and script syntax checks passed. CP22 commit is pending after final review.

## Checkpoint 23 — completed locally

- Implemented the static official project site under `website/` and added Pages artifact assembly to the existing main-only deployment workflow. The new path is `/project/`; production was not deployed and the game root/`/versions/` build path was not changed.
- Added source-based generation from changelog, exact semantic tags/commits, Release snapshots and screenshot provenance. Public GitHub API synchronization refreshed a token-free local JSON snapshot (12 Releases, 28 tags, 0 stars/forks/open issues at the sync time); the sync keeps the saved snapshot when GitHub is unavailable.
- Added History (15 versions), Roadmap status filter, Gallery filtering/preview and matched-scene comparison, development data derived from the repository’s earliest authored commit (2026-06-13) and git counts, plus an honest no-benchmark-results state.
- Preview: `http://127.0.0.1:4175/project/` using `python3 -m http.server 4175 --bind 127.0.0.1 --directory site` after assembly.
- Node 22 static assembly passed. Desktop 1440×1000 and mobile 390×844 Playwright QA passed: 15 versions, 17 historical captures, roadmap, filters, preview/comparison, working mobile navigation, image/link integrity, keyboard skip link, reduced-motion behavior, empty benchmark view, no localStorage change and zero console/page errors.
- Actual site screenshots and conditions are recorded at `website/assets/screenshots/site/`; production remains untouched. CP23 local commit is pending review.
