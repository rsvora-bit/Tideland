# CP09 — Final Release Preparation Report & Execution Plan (Tideland v0.18.0 — Living World)

- **Date:** 2026-12-17
- **Target Branch:** `dev/v0.18.0-living-world`
- **Audited Candidate Commit:** `a842a506a91f506d75d73000fcfd157306a7902e`
- **Published Baseline (`main` / `v0.17.0`):** `f1f2e4ea0bfdaebe1b18a6ddc2b148a9d3f02afe` (immutable tag `v0.17.0` preserved)
- **M5 Hardware Performance Gate Verdict:** **PASS WITH WARNINGS (Approved by Roman on 2026-12-17; startup optimization deferred to `v0.19.0`)**
- **Experimental Candidates (`CP03`, `CP05`, `CP06`, `CP07`):** Explicitly approved by Roman on 2026-12-17 to remain isolated in ordinary `v0.18.0` worlds.
- **Release Metadata State:** Bumped on `dev/v0.18.0-living-world` to **`0.18.0` / `EA-18.0` (`Living World`)** as authorized for the release candidate (NOT yet tagged, merged to `main`, or published).

---

## 1. Final Change Audit vs. `v0.17.0` (`f1f2e4e..a842a506`)

- **Diff volume:** `175` files changed (`+12,455` / `-1,273` lines).
- **Dependencies:** `git diff f1f2e4e..a842a506 -- package-lock.json` is empty (`0` dependency additions/upgrades; only 4 QA/budget scripts added to `package.json`).
- **Safety scan:** Zero tracked secrets, zero `.env`/key files, zero player save slots, zero build output folders (`dist/`, `site/`), zero modifications to legacy save keys or `v0.7.7`–`v0.17.0` tags.
- **Ordinary-world asset/feature isolation (`CP03`, `CP05`, `CP06`, `CP07`):**
  - **Active in Revision-6 ordinary worlds:** `128 m` spatial tree cell culling & authored LODs with immediate camera-pose invalidation, 360° nearby shadow-caster keep ring, and exclusive falling-tree instance ownership (`RB-1`); shoreline `swashWet` coastal sand sheen (`roughness = 0.24`); storm splash opacity tuning; Tech Tree reload canvas-focus recovery; `FrameIntervalMonitor` live stall visibility; and Original (`CP04`) terrain renderer.
  - **Strictly isolated / disabled by default in ordinary worlds:** `CP03` `tree_small_02` impostor layer (`setDevelopmentTreeSmallImpostorEnabled`, Development Island only), `CP05` 61-profile gallery & 7-family KTX2 candidates (WebP default intact), `CP06` Beer-Lambert / swash surge / low-sun Mie scatter candidate flags (`waterCandidate` / `atmosphereCandidate`), and `CP07` `WorldDiversityLayer` (`setDevelopmentDiversityMode`, Development Island / Temporary Test World only while `searsia_lucida` awaits decimation).

---

## 2. Targeted CRLF Protection (`.gitattributes`)

- **Verification before & after adding `.gitattributes`:**
  - `git ls-files --eol` prior to `.gitattributes`: `697` `i/-text` (binary assets), `616` `i/lf`, `9` `i/none` (`public/assets/icons/*.svg` single-line SVGs), **0** `crlf` or `mixed` files in index.
  - `.gitattributes` enforces `text eol=lf` across source/config/doc/text-GLTF extensions (`*.ts`, `*.js`, `*.mjs`, `*.json`, `*.md`, `*.css`, `*.html`, `*.svg`, `*.yml`, `*.py`, `*.gltf`, `*.asset`, etc.) and explicit `binary` (`-text`) across all asset binaries (`*.png`, `*.webp`, `*.jpg`, `*.jpeg`, `*.ktx2`, `*.glb`, `*.bin`, `*.woff`, `*.woff2`, `*.wasm`, `*.ico`).
  - Verified that `ProjectSettings/ShaderGraphSettings 2.asset` (`%YAML 1.1`) stays `i/lf attr/text=auto eol=lf`, all `697` binary files stay `-text`, `git diff --name-only` touches zero tracked files, and zero binary assets change or undergo mass renormalization.

---

## 3. Hardware Gates Summary & `v0.19.0` Startup Backlog

- **Apple M5 Metal (`FINAL-M5-HARDWARE-VALIDATION.md`):** **PASS WITH WARNINGS – navržená výjimka čekající na schválení vlastníkem**
  - Controlled clean-host runs (`cold-1..3`, `warm-prime`, `warm-1..3`; Parallels stopped, `Battery Power 89–86%`):
    - **`cold-1`**: **17/17 PASS** (`menuReadyMs: 5451 ms <= 5500 ms`, `inGameStartupMs: 227 ms <= 350 ms`, GPU `p50: 8.131 ms`, `p95: 9.973 ms`).
    - **All 7 runs**: GPU `p50` (`7.810–9.634 ms`), GPU `p95` (`9.844–11.792 ms`), valid timer queries (`30–32` samples, `0` drops/disjoint), draws (`453–490`), triangles (`~2.36M`, **-26.0%** vs `v0.17.0`'s `3,194,880`), decoded scene texture estimate (`27,262,076 B`), and `inGameStartupMs` (`182–227 ms`) **PASSED 7/7**.
    - **`6/7` runs (`cold-2..3`, `warm-prime`, `warm-1..3`)** exceeded `menuReadyMs <= 5500 ms` (`6002–7712 ms`) due to fanless battery TDP/DVFS scaling across continuous runs (`new Environment()` `751 → 2136 ms`) combined with `compileAsync` `2000 ms` timeout (`precompileTimedOut: true`). Original `cp02-m5-high-spawn-v1.json` limits remain untouched.
  - All M5 regressions (`CP03/CP05` KTX2 `BC7`/`36492` + WebP fallback + impostor, `CP06` 3 profiles × 35 GPU samples, `CP07`, `RB-1`) + Vitest (`95/95` files, `808/808` tests) + `vite build` + `check-no-qa-bridge.mjs` **PASS**.
- **Windows RTX 5060 D3D11 (Separate Platform) & Unpushed Windows Docs Caveat:**
  - Headless RTX 5060 `1280×720` baseline results (`GPU p50: 2.426 ms`, `p95: 3.830 ms`, `120` samples) are recorded separately in `docs/worklog/2026-12-16/FINAL-STABILIZATION-WINDOWS-RTX5060.md`.
  - Roman-reported Windows RTX 5060 validation (`2026-12-17`): **`262.3 RAF FPS`**, **`188 FPS 1% low`** at **`1080p High`**, **`Tech Tree 50/50`**, and **manual interactive test PASS**.
  - **Transparent provenance note:** Raw/unpushed Windows-local validation documents or logs from that `1080p High` / `Tech Tree 50/50` session reside on the Windows machine and are not accessible from this macOS worktree; no missing raw files were fabricated or overwritten.
- **Owner Approvals Recorded:** Roman visually approved all 13 verification screenshots (**PASS**) and manually verified Pointer Lock, ESC, inventory, tree chopping, 180° turn, and save/reload (**PASS**).
- **`v0.19.0` Backlog Recorded (`docs/ROADMAP-WEB.md`):** Yield/async splitting of synchronous `new Environment()` construction (`IslandTerrain`, layout, canvas textures), `GameApp.warmUpWorld()` rework (`compileAsync` timeout vs targeted shader precompile + removing `120 ms` tail sleep), and noise-query caching for `populateGrass()`.

---

## 4. Documentation, Release Notes, Checklists & Versioning Completeness

| Item | Current State | Ready for CP09 Bump? | Action Needed at Release Authorization |
| --- | --- | --- | --- |
| `package.json` & `package-lock.json` | `0.17.0` | Ready (held intentionally) | Bump both to `0.18.0` (`packages[""].version` included) |
| `src/config/version.ts` | `0.17.0` / `EA-17.0` / `2026-12-13` | Ready (held intentionally) | Update to `0.18.0` / `EA-18.0` / release date + prepend `CHANGELOG` entry (`Living World`) |
| `CHANGELOG.md` | Starts at `v0.17.0` | Drafted in `RELEASE-NOTES-v0.18.0-DRAFT.md` | Prepend exact `## v0.18.0 / EA-18.0 — Living World (YYYY-MM-DD)` heading + bullets matching `version.ts` |
| `README.md` | `**Source version:** v0.17.0 / EA-17.0`, points to `v0.17.0.md` | Needs bump-time sync | Update `**Source version:** v0.18.0 / EA-18.0`, dev status paragraph & link to `./docs/releases/v0.18.0.md` |
| `docs/releases/v0.18.0.md` & `README.md` | Not created yet (`DRAFT` exists) | Needs bump-time creation | Create `docs/releases/v0.18.0.md` from `RELEASE-NOTES-v0.18.0-DRAFT.md` & link in `docs/releases/README.md` |
| `website/data/*` & `scripts/build-project-site.mjs` | `development.json` still references `v0.17.0` branch/checkpoint; `build-project-site.mjs` checks `v0.17.0` | Needs CP09 / post-tag sync | Update `development.json` (`activeBranch`, `completedCheckpoints`) & extend `build-project-site.mjs` milestone update for `v0.18.0` (`living-world`); `versions.json` & `github-snapshot.json` refresh at Pages/site build |
| `scripts/verify-release-metadata.mjs` | Passes on `0.17.0` | Verified script | Re-run after bump to confirm all 5 metadata files match verbatim |

---

## 5. Verified CI Routing, Required Jobs & Historical Compatibility

- **CI Routing Verification (`scripts/ci-routing.mjs` + `tests/unit/ci/ci-routing.test.ts` 18/18 PASS):**
  - Pushing only `docs/**/*.md` + `docs/worklog/**` runs **`docs-only`**.
  - Including `.gitattributes` triggers **`conservative-fallback`** (runs Quick CI + builds + active browser suites; skips `parity` & `archive` — which require `tier=full-release`).
  - Manual **`workflow_dispatch` with `tier=full-release`** sets `is_release_validation=true`, `needs_prod_build=true`, `needs_qa_build=true`, and enables **all 14 subsystems / 0 skipped**:
    `changes`, `validate`, `build-production`, `build-qa`, `production-bridge-check`, `browser-world-qa`, `browser-save-qa`, `island-world`, `rendering`, `cp06-living-world-qa`, `vegetation`, `tree-culling-cp07-qa`, `material-shared`, `cp03-cp05-integration-qa`, `material-shards` (`6` parallel shards = **all 61 material profiles**), `geometry-collision-qa`, `legacy-parity-qa` (**Legacy v0.16 Rock Parity**), `interface-browser-qa`, `tech-tree-qa` (all 49 assertions), `project-release-qa`, `archive-build-qa`, and final strict `ci-summary` (**27 total job executions**).
- **Historical Compatibility Verification:**
  - `node --test scripts/verify-version-archive.test.mjs`: **1/1 PASS**.
  - Semantic tag inventory verified untouched (`17` tags: `v0.7.7`–`v0.17.0`).
  - `archive-build-qa` rebuilds all `17` historical snapshots locally (`build-version-archive.mjs`), checks manifest & namespace isolation (`verify-version-archive.mjs`), and executes `archive-browser-qa.mjs` across every version + copied `v0.14.1` baseline save migration (170 min step timeout, 180 min job timeout).

---

## 6. Ordered CP09 Execution Plan (Execute ONLY Upon Owner Authorization)

1. **Owner Sign-Off & Pre-Bump Consolidation:**
   - Obtain Roman's explicit approval on: (a) M5 `PASS WITH WARNINGS` startup exception (`v0.19.0` backlog), (b) keeping `CP03/CP05/CP06/CP07` preview candidates disabled in ordinary worlds, and (c) consolidating any unpushed Windows RTX 5060 docs + `.gitattributes` + current CP09 prep docs onto `dev/v0.18.0-living-world`.
2. **Version Bump & Metadata Sync Commit (`dev/v0.18.0-living-world`):**
   - Bump `package.json`, `package-lock.json`, `src/config/version.ts` (`0.18.0` / `EA-18.0`), `CHANGELOG.md`, `README.md`, `docs/releases/v0.18.0.md`, `docs/releases/README.md`, and `website/data/development.json` / `scripts/build-project-site.mjs` (`living-world` status after release).
   - Run `node scripts/verify-release-metadata.mjs`, `npm test`, `npm run build` + `check-no-qa-bridge.mjs`.
   - Push to `dev/v0.18.0-living-world` (verify remote `HEAD` first, fast-forward only).
3. **Mandatory Full Release QA (`workflow_dispatch`, `tier=full-release`):**
   - Trigger `tideland-ci.yml` on exact version-bumped `dev/v0.18.0-living-world` SHA with `tier=full-release`.
   - Require **27/27 job executions GREEN** (`ci-summary` PASS with `isReleaseValidation=true`, including `archive-build-qa`, `legacy-parity-qa`, `tech-tree-qa`, all 6 `material-shards`, `project-release-qa`).
4. **Release PR, Merge & Tag Publication (Requires Explicit Release Authorization):**
   - Open/merge release PR from `dev/v0.18.0-living-world` → `main` (no history rewrite).
   - Fetch `main`, verify exact merge SHA, confirm tag `v0.18.0` does not exist, create and push annotated tag `v0.18.0` -> triggers `tideland-release.yml` (`gh release create v0.18.0`).
   - Run/verify `tideland-pages.yml` on `main` **after** `v0.18.0` tag exists; verify live game, `/versions/`, `/versions/v0.18.0/`, and `/project/` in a real browser, then execute final post-publication metadata sync commit (`RELEASE-CHECKLIST.md` Sections C–E).
