# Tideland v0.18.0 (`Living World`) — Pre-Release Validation Checklist

- **Target Branch:** `dev/v0.18.0-living-world`
- **Validated Candidate SHA:** `a842a506a91f506d75d73000fcfd157306a7902e`
- **Current Immutable Production Baseline:** `main` / `v0.17.0` (`f1f2e4ea0bfdaebe1b18a6ddc2b148a9d3f02afe`)
- **Automated CI Status:** CI #356 **SUCCESS** (`26` passed, `0` failed, `2` skipped by PR/dev routing: Historical Archive Compatibility & Legacy v0.16 Rock Parity)

## 1. Owner Approvals (Roman — Explicitly Confirmed 2026-12-17)

- [x] **Visual acceptance of all 13 gallery/verification screenshots:** **PASS without reservations** (confirmed by Roman across Development Island & preview candidates).
- [x] **Manual interactive gameplay & input verification:** **PASS** (Pointer Lock engagement, `Escape` pause/resume, `Tab` inventory, tree chopping, rapid 180° rotation, save & reload verified manually by Roman).
- [x] **Apple M5 performance gate disposition (`2026-12-17`):** Roman explicitly approved **M5 `PASS WITH WARNINGS`** (preserving original budget limits and moving startup optimization into `v0.19.0`).
- [x] **Isolation of experimental candidates (`CP03`, `CP05`, `CP06`, `CP07`):** Roman explicitly approved keeping all four experimental candidate tracks isolated from ordinary worlds in `v0.18.0`.
- [x] **CP09 release-candidate preparation authorization (`2026-12-17`):** Roman authorized documentation consolidation, `.gitattributes` CRLF fix, version bump (`0.18.0` / `EA-18.0` / `Living World`), dev branch push, and `tier=full-release` CI execution (merge to `main`, `v0.18.0` tag, GitHub Release, and production Pages deploy still await separate final publication sign-off).

## 2. Windows RTX 5060 Hardware QA (Kept Separate from Apple M5)

See [FINAL-STABILIZATION-WINDOWS-RTX5060.md](../2026-12-16/FINAL-STABILIZATION-WINDOWS-RTX5060.md) and [WINDOWS-RTX5060-VALIDATION-CHECKLIST.md](../2026-12-16/WINDOWS-RTX5060-VALIDATION-CHECKLIST.md):

- [x] Clean-SHA Windows NVIDIA RTX 5060 (`d3d11`, Chrome 153, `1280×720`) `world-performance-qa.mjs` (`GPU p50: 2.426 ms`, `p95: 3.830 ms`, `120` valid samples, `490` draws, `2,363,492` tris, `27,262,076 B` decoded textures, `precompileTimedOut: false`).
- [x] Windows RTX 5060 `1080p High` & Tech Tree validation (reported 2026-12-17): **`262.3 RAF FPS`**, **`188 FPS 1% low`** at `1080p High`, **`Tech Tree 50/50`**, and manual interactive test **PASS**. *(Transparent note: any unpushed Windows-local logs/documents from that session reside on the Windows host and are not directly accessible from this macOS worktree.)*
- [x] Windows `CP03/CP05` (KTX2 `BC7`/`36492` + WebP fallback + impostor hysteresis), `CP06` (3 coast profiles × `120` GPU samples: `0.859 / 0.861 / 0.900 ms p50`), `CP07` (`19` batches, `713,072` tris), and `RB-1` tree-culling regression passed.

## 3. Apple M5 Metal Hardware QA (Kept Separate from Windows RTX 5060)

See [FINAL-M5-HARDWARE-VALIDATION.md](FINAL-M5-HARDWARE-VALIDATION.md):

- [x] Synced clean detached candidate `a842a506a91f506d75d73000fcfd157306a7902e` verified on headed Chrome `159.0.8154.59` with `ANGLE (Apple, ANGLE Metal Renderer: Apple M5, Unspecified Version)`, `1280×720`, `DPR 1`, `VSync off`.
- [x] **GPU & Scene Budgets (16/17 non-startup/world-entry checks):** Passed **all** clean runs (`GPU p50: 7.810–9.634 ms <= 11.5 ms`, `GPU p95: 9.844–11.792 ms <= 12.5 ms`, `30–32` valid samples with `0` drops/disjoint, `453–490` draws, `2,358,268–2,363,492` tris / **-26.0%** vs `v0.17.0`, `27,262,076 B` scene texture estimate). `inGameStartupMs` passed **7/7** controlled clean runs (`182–227 ms <= 350 ms`).
- [x] **Controlled Clean-Host Startup (`menuReadyMs <= 5500 ms`) — M5 Verdict: `PASS WITH WARNINGS` (Approved by Roman 2026-12-17; startup work in `v0.19.0`):** With Parallels stopped (`Battery Power 89–86%`), clean `cold-1` passed **17/17** (`menuReadyMs: 5451 ms`, `inGameStartupMs: 227 ms`). Continuous back-to-back runs 2–7 (`cold-2/3`, `warm-prime`, `warm-1..3`) exceeded `5500 ms` (`6002–7712 ms`, `16/17`) as `new Environment` slowed (`751 → 2136 ms` via fanless battery TDP/DVFS scaling) plus `compileAsync` `2000 ms` timeout (`precompileTimedOut: true`). Original `cp02-m5-high-spawn-v1.json` budgets and all measured numbers remain preserved unaltered; further startup optimization is queued in `v0.19.0` (`docs/ROADMAP-WEB.md`).
- [ ] **Unpushed Windows validation files note:** Raw unpushed validation logs/documents from Roman's `1080p High` (`262.3 RAF FPS`, `188 FPS 1% low`) and `Tech Tree 50/50` Windows session remain on the Windows machine (not accessible locally from macOS; check before final merge if archiving raw logs is desired).
- [x] **M5 Regressions:** `CP03/CP05` (impostors + 7-family KTX2 `BC7`/`36492` + WebP fallback), `CP06` (3 profiles × `35` valid GPU samples), `CP07` (`19` batches, `8` single-LOD landmarks), and `RB-1` (`180°` re-cull, nearby shadow ring, falling tree ownership, save/reload) all **PASS** with `0` errors.
- [x] **Local Clean-SHA Unit & Production Build Gates:** Vitest **95/95 files (808/808 tests)**, `tsc --noEmit`, `VITE_TIDELAND_QA=0 npm run build`, and `check-no-qa-bridge.mjs` **PASS**.

## 4. Remaining Mandatory Gates Before Publication (`CP09`)

- [ ] Complete **`tier=full-release`** GitHub Actions QA on the final version-bumped release candidate SHA (including **Historical Archive Compatibility** across `v0.7.7`–`v0.17.0` and **Legacy v0.16 Rock Parity**).
- [ ] Complete independent ChatGPT review of the final release candidate and CI Full Release QA outcome.
- [ ] Upon Roman's separate final publication authorization: merge into `main`, create annotated tag `v0.18.0`, verify GitHub Release + Pages `/versions/v0.18.0/` + live playability.
