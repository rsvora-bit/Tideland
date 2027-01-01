# Release checklist — reusable for each version

Copy this checklist into the release review; mark only verified facts. A published GitHub Release and a verified public deployment are separate states.

## A. Candidate and authorization
- [ ] Owner authorized release and scope; version, title, target branch and candidate SHA recorded.
- [ ] Main and development heads verified; no conflicting release operation or PR.
- [ ] Full diff reviewed; no secrets, real saves, accidental generated builds, unrelated dependencies or unlicensed assets.
- [ ] Source version, package.json, package-lock.json, src/config/version.ts, changelog and README source marker match; metadata verification passes. `node scripts/prepare-release.mjs YYYY-MM-DD` sets all of them at once; run it only when the date of the release is known.
- [ ] Unit tests and production build pass; security audit reviewed (not just successful audit upload).
- [ ] Relevant browser world/save/interface and Tech Tree QA pass; full historical archive QA and copied-save migration evidence recorded. Verify release branch routing before accepting the gate.
- [ ] Exact SHA or documented unchanged-code evidence; no skipped test represented as pass.
- [ ] For v0.17.0 and every later release: dedicated Development Island main-menu entry launches the isolated fixture without a save slot; F3 route, reset, exit/reload, failed-launch safety, and normal save/settings isolation verified. Historical versions remain immutable.
- [ ] Performance limitations disclosed; only representative approved results published.
- [ ] For v0.17.0: approved asset provenance and blockers/fallbacks recorded; actual full-world lighting, shadows, materials, vegetation, atmosphere/weather and water reviewed; matched hardware evidence, effective preset settings and owner visual acceptance recorded. See RENDERING-OVERHAUL.md. No island-only acceptance used as release approval.

## B. Repository and website preparation
- [ ] README: correct version, actual development branch, links and screenshot provenance.
- [ ] README launcher section: versions and links match the published [Tideland Launcher releases](https://github.com/rsvora-bit/Tideland-Launcher/releases/latest), including Windows EXE and macOS DMG when available. Do not link a package before it is published.
- [ ] CHANGELOG: correct heading/date/features and limitations, no stale current-release claims.
- [ ] AGENTS and roadmap: correct baseline, active work, future plan.
- [ ] Release notes, docs index, release/resume status: accurate current state, historical evidence retained.
- [ ] Website source and generated data: development.json, roadmap.json, versions.json, github-snapshot.json, benchmark data, screenshot index as applicable. Never invent captures or benchmark results.
- [ ] Website build and targeted checks cover project history, release links, archive paths, gallery, roadmap, mobile/desktop and version labels.
- [ ] Before publication, describe candidate as unpublished. After publication, update current-state documents and website data with actual publication facts, not guesses.

## C. Merge and immutable release
- [ ] PR title/body includes evidence, limitations and review links; base main and expected head verified.
- [ ] Required checks green and no merge conflicts; owner authorization still valid.
- [ ] Merge without history rewrite; verify main and actual merge SHA.
- [ ] New semantic tag does not exist before creation; create tag against intended immutable commit. Never change historical refs.
- [ ] GitHub Release published against exact tag, correct title and notes; verify tag target and release URL.
- [ ] Complete any post-publication metadata synchronization in a single scoped commit when needed.

## D. Production Pages — critical
- [ ] Start fresh main Pages run after tag exists (or verify existing run fetched the new tag).
- [ ] Workflow assembles current game, project site and all semantic tag archives; archive manifest matches exact tags and source commits; namespace isolation preserved.
- [ ] Build upload and deploy select the same unique artifact name. Never blindly retry a run containing duplicate artifacts.
- [ ] Deployment job succeeds from main; confirm actual deployment source SHA.
- [ ] Latest game URL returns success and identifies correct build; real browser reaches menu/gameplay or explicitly note inability and obtain real-device confirmation.
- [ ] /versions/ lists the new tag; /versions/vX.Y.Z/ returns success and loads the intended tagged build. Check manifest and entry assets; historical links remain valid.
- [ ] /project/ shows the correct public version, release history, roadmap, development state and benchmark policy; check representative pages/assets.
- [ ] Distinguish GitHub published, Pages deployed and browser verified. Keep unresolved issues visible; don't mark checklist complete prematurely.

## E. Handoff
- [ ] New branch starts from updated main and includes the current policies. Future version not prematurely tagged/published.
- [ ] Report final main/tag/branch SHAs, PR/Release/Pages URLs, actual checks, known issues and next action.
- [ ] No unnecessary reruns, extra checkpoints, or duplicate automation. Preserve all saves and historical releases.
