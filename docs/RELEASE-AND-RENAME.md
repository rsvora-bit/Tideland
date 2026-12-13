# Tideland repository migration and release preservation

## Verified state (2026-12-04)

The repository was renamed from rsvora-bit/RUST---clon to rsvora-bit/Tideland before checkpoint 09. Both repository lookups resolve to the same GitHub repository ID 1268686154. At that historical checkpoint, draft PR #18 and main baseline 52a2bbcb49cd0a8bfdf1785637f525fd1b583e22 remain accessible. No branch or tag is deleted, moved or created by this checkpoint. The connector does not expose a complete tag listing or repository administration mutation; verify the inventory independently with Git.

## Local clones

From the existing Tideland checkout (do not clone over an existing working tree):

```sh
git remote -v
git remote set-url origin https://github.com/rsvora-bit/Tideland.git
git fetch origin --tags
git status
git ls-remote --tags origin
```

For SSH remotes use git@github.com:rsvora-bit/Tideland.git instead. Do not force-fetch or force-push tags. Before future releases, retain a sorted tag/ref inventory and compare each existing tag SHA against the previous recorded list. GitHub redirects the old repository URL, not the Pages project URL; do not reuse the old repository name.

## Public site and saved worlds

- Expected current Pages URL: https://rsvora-bit.github.io/Tideland/
- Archive: https://rsvora-bit.github.io/Tideland/versions/
- Release metadata: https://rsvora-bit.github.io/Tideland/versions/manifest.json (available only after the new archive builder is deployed).
- Existing vite.config.ts uses base './'; no hardcoded asset prefix change is necessary for current builds. Test each historical tag build independently because its own Vite configuration applies.
- The archive builder rebuilds each immutable vX.Y.Z tag in a detached worktree and injects its existing tag-specific localStorage prefix. Preserve these prefixes and live save keys. With both project paths on the same HTTPS origin, localStorage is origin-scoped rather than path-scoped, so a path-only rename should retain saved data in the same browser profile. Confirm actual slots and archived save isolation; do not clear browser data or change origin/protocol.
- Current README links and archive release navigation are updated only in development. Old release notes and tag source snapshots remain historical records. Old external Pages links may need manual correction; the old Pages path is not automatically redirected.
- For a future release, run the existing Pages workflow from main only after the release gates and explicit owner authorization; then check site status, asset requests, the current game and every archived version. If needed, a manual workflow run from main can rebuild the existing production release, not the development candidate. Do not trigger deployment from a development checkpoint.

## Immutable releases

1. Keep all existing vX.Y.Z tags, releases and commits. Never retag, force-push, or delete historical refs.
2. Develop and validate on dev; a checkpoint is not a release. Complete unit tests, TypeScript build, World QA, Save QA, visual review and matched hardware performance checks.
3. Prepare version metadata on the development candidate before final CI. Only after required gates and explicit owner approval, integrate the exact validated candidate into main without introducing unvalidated content, then create a new semantic-version tag pointing to that commit. Confirm tag does not exist first. Verify Pages includes the new archive once main and tag exist; start a fresh main Pages workflow if the initial main push raced the tag. Never retag.
4. Publish release metadata with screenshots and actual test results. Build the site and archive from all tags. Compare the generated manifest against the remote tag inventory, confirm each tag resolves to the same commit, and smoke-test each archived URL.
5. For a release defect create a new patch version, never modify an existing tag. Document rollback options without erasing any previous release.

Reference: https://docs.github.com/en/repositories/creating-and-managing-repositories/renaming-a-repository

## Checkpoint 10 — release candidate gate

The read-only archive verifier (`node scripts/verify-version-archive.mjs site`) now runs automatically at the end of archive assembly. It checks every local semantic release tag against the manifest, verifies the exact resolved commit, archive links, entry module files, and placement of the original tag-specific save prefix before the module. It does not execute historical games or prove that every storage operation is isolated.

The fixture regression (`node --test scripts/verify-version-archive.test.mjs`) passed locally on Node 22.16.0 with two temporary tags, including negative cases for missing snapshots, wrong commit IDs, missing save prefix and absent module asset. Both tested script blob hashes matched GitHub. No actual project tags were modified. The development CI now captures `git ls-remote --tags --refs origin` as a read-only artifact; compare it with prior inventories before tagging. A full historical archive build and actual browser checks are still required.

### v0.15.0 release candidate checklist
- [x] Validated Foundation baseline 7d860cba91fc46dd84854e367c8463cd1a1cf0c9: 616/616 unit tests, 64 test files, build, World QA and Save QA (push CI #168 / 47433693567). Revalidate any later candidate commit.
- [x] Integrated #22 → #21 → #20 by fast-forward, preserving history; #168 confirmed Foundation. All development branches retained.
- [ ] Review actual gameplay, inventory, terrain and wet-weather screenshots; run matching hardware FPS/frame-time measurements and verify existing saves in a separate test profile.
- [x] Build and verify all 14 historical snapshots, confirm identical remote tag inventory before/after: CI #170 / 47438424833 at dd2bb4a. No deployment.
- [x] All 14 historical browser worlds, archive isolation and two baseline fixture migrations passed in #174 at 0215095.
- [ ] Confirm public URLs after authorized deployment, including new fifteenth tag.
- [x] Prepare consistent package/version constants, changelog and release notes in checkpoint 18.
- [ ] Validate that exact final release commit before creating a tag.
- [ ] Owner approval required before changing main, creating a release tag, or deploying Pages. Keep all existing tags/releases/branches.

## Checkpoint 15 — release preparation (not published)

Reviewed the 15 actual CI #168 screenshots: loading, menu at three viewport sizes, empty five-slot browser, gameplay, inventory and storm diagnostics. UI hierarchy is improved; grass distribution, sparse tree silhouettes and terrain variation remain next-stage visual priorities. Screenshot review does not establish hardware FPS or legacy-save compatibility.

Foundation push CI now includes a separate, read-only archive build job: fetch all tags, build current candidate, assemble historical snapshots in detached worktrees, verify manifest and relative entry assets, upload manifest and tag inventory. It has no Pages deployment permission or publishing step. Full archive execution and historical browser playability remain distinct checks. A failed historical build must be investigated without changing its tag.

v0.15.0 / EA-15.0 Foundation was published on 2026-12-05; v0.16.0 superseded it on 2026-12-06. The checkpoint-18 release-gate list below is a historical snapshot; the v0.16.0 candidate now has prepared metadata, exact-SHA CI #186 success, CP29 Tech Tree QA and qualified A/B evidence. See the current v0.16.0 release checklist at the end of this file and the detailed CP29 report. A development candidate is not a public release.

## Checkpoint 16 — historical browser compatibility

CI #170 passed all four jobs at dd2bb4a97121fa4267332df1524adb905c603620, including 616 unit tests, production build, World QA, Save QA and the full 14-tag archive build. New archive-browser QA runs the locally served archive in a clean Chromium context, creates two actual v0.14.1 saves, copies their bytes into live slots, checks world identity/inventory, saves and reloads, and opens all other historical games while checking physical save keys for cross-version writes. Per-version JSON and failure screenshots are uploaded. Execution is pending; no browser compatibility result or hardware performance claim yet. This tests newly created historical fixtures, not owner saves. No public deployment or version bump.

## Checkpoint 17 — compatibility repair and CI policy

CI #172 (47448447063) failed in the v0.14.1 fixture with `Expected populated fixture inventory`: `dev('resources')` requires Testing Mode. Migration was not executed. The other 13 historical world/save smoke checks, all 14 builds, unchanged remote tags, current unit/build, World QA and Save QA passed. Archive job ran about 64 minutes. The failure does not establish a damaged save.

Use the historical `gather(id)` QA hook (actual GameApp gathering and simulation rules, no mouse targeting/cooldown test) for existing wood/fiber/berries nodes in normal worlds. Assert inventory gain and matching depletion, saved inventory, and preservation of harvested node state on both copied slots through load/save/reload. Full rerun pending.

For everyday features use dev topic branches, where unit/build, World QA and Save QA run without the hour-long archive suite. Integrate to Foundation only after topic CI is green; every Foundation push still requires full archive build, all historical browser checks and both copied-slot migrations. Manual workflow_dispatch may be used on Foundation when available (GitHub requires the workflow on the default branch); no deployment. Before any release, require complete successful evidence on the exact candidate SHA, unchanged historical refs, actual owner-save review and matched hardware performance. A skipped archive check is never release evidence. No tag or version changes in this checkpoint.

## Checkpoint 18 — prepared release, not publication (2026-12-05)

CI #174 / 47490061831 passed all four jobs at 0215095, including all 14 historical worlds and both copied baseline fixture saves. Historical refs remained identical. Owner confirmed the separate Vercel preview works; no hardware FPS was measured. Three real historical saves were parsed privately, but actual runtime migration remains unverified. Never publish owner-save data in source, artifacts or releases.

The candidate is now versioned 0.15.0 / EA-15.0, with prepared release metadata. Final CI must pass on the exact candidate SHA before any publication. The Vercel build reported three npm advisories (two moderate, one high), without package attribution in the log. Collect full and runtime-only npm audit reports in CI; review findings before approval. Do not confuse a successful build with security clearance. No main, tag, branch deletion or save changes are authorized by this checkpoint. The date 2026-12-05 is the candidate metadata date; actual GitHub release publication time is authoritative.

## v0.16.0 / EA-16.0 — final release checklist (CP30 historical snapshot, 2026-12-06)

**Candidate:** `238a3fd805c5b4589a8c6efb0a7a985016e33d41` on `dev/v0.16.0-interface`. **Current public release:** v0.15.0 / EA-15.0. **Candidate disposition:** READY WITH WARNINGS.

- [x] Candidate metadata and release-note draft prepared; public website/version data continue to identify v0.15.0 as the latest published release.
- [x] Exact-candidate CI #186 succeeded, 5/5 jobs: validation, archive build/browser QA, save/world browser QA, and Interface QA. The archive gate verified all 15 historical semantic versions and unchanged historical refs.
- [x] CP29 targeted Tech Tree QA passed 49/49 on the candidate in headed Chrome using ANGLE / NVIDIA RTX 5060 / Direct3D 11. No application console errors.
- [x] CP25 isolated owner-save checks covered copies of v0.12.0, v0.11.0 and v0.9.1; original export remained unchanged. CI #186 also passed the ordinary world/save browser gates.
- [x] CP29 matched static menu-preview A/B completed: five measured runs per version, VSync off, alternating order. Difference +0.12% candidate average callback FPS; report order effect, p95 and 1% lows without presenting it as GPU or active-gameplay performance.
- [x] Keep benchmark results private/internal; website public benchmark data remain empty.
- [ ] Pull request review from `dev/v0.16.0-interface` into `main`, then obtain explicit owner approval for merge.
- [ ] Before publication, confirm the required release/security policy and resolve whether a dedicated active-gameplay performance sign-off is required. CP29 did not measure GPU timestamps or an active gameplay route.
- [ ] Only after separate authorization: merge the reviewed exact candidate, create the previously absent v0.16.0 tag and GitHub Release, and deploy Pages. Preserve every existing tag and release; validate public and archived URLs after deployment.

## Publication and archive follow-up (2026-12-07)

Published on 2026-12-06 via PR #23; immutable tag `v0.16.0` points to `6a8b66efd501abdfd157e0f6843e33960fa7e595`. CI #187 passed full QA on `7b4e8b8`; CI #188 verified the subsequent CI-only change `d3eebdd`, and CI #189/#190 passed. Pages #63 initially deployed the latest game before the tag was present. The owner confirmed the live game loads. Archive publication is being repaired; a new Pages run and URL verification are required. The CP29 performance limitations remain applicable.

- [x] PR #23 reviewed and merged under owner authorization; release and tag exist.
- [x] Latest game loads on the owner's PC.
- [ ] Verify standalone archive URL after a fresh Pages deployment.
- [x] Development branch `dev/v0.17.0-world-overhaul` created from the published baseline.

Pages upload and deploy use an attempt-specific artifact name to prevent duplicate `github-pages` artifacts on build retries. Full archive assembly validates exact tag inventory. Historical tags and published release objects remain immutable.
