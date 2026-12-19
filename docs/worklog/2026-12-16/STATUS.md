# Tideland v0.18.0 — CP08 / CI #352 follow-up

Updated: 2026-12-16 03:05 CET

## Task List

- [x] Fetch and verify canonical branch HEAD and inspect the preserved local candidate.
- [x] Review terminal CI #352 logs and identify the three actual failures.
- [x] Reproduce the overlay-to-gameplay focus and Pointer Lock transition on Apple M5 / ANGLE Metal.
- [x] Add bounded handling for intentional unlock notifications, restore keyboard focus to the game canvas, and add strict regression coverage.
- [x] Extend the existing Tech Tree QA with a focused workbench-return assertion and pointer/focus event evidence.
- [x] Increase only the vegetation QA job/step runtime budget after its final checks were cut off by the 48-minute step limit.
- [x] Run focused tests, the complete unit suite, TypeScript, QA and production builds, production bridge exclusion, syntax, YAML and diff checks.
- [ ] Complete full browser suites on a runner that can keep Chromium alive for more than 30 seconds; the full Tech Tree script hit the local 30-second ceiling.
- [x] Commit this scoped patch after local validation; the isolated integration commit is `4bb7b79` (`fix(ci): preserve focus across overlay transitions`).
- [ ] Push only after rechecking canonical remote HEAD and active required CI; then inspect exact-SHA CI.
- [ ] Resume remaining CP03–CP08 development after this failure is integrated.

## Git and CI

- Integration base: `bd9e8cea86aa4e349fce97a8ef1d4fefceca622b` (`origin/dev/v0.18.0-living-world`).
- The original candidate checkout is preserved separately at `/Users/romansvora/.codex/worktrees/v018/Tideland-cp05-integrated-prep`, local branch `codex/cp05-integrated-prep`, HEAD `1b7d896f9bd5cc50cbb33e64cde18d14d5642fd9`.
- This scoped integration checkout is `/Users/romansvora/.codex/worktrees/v018/Tideland-pointerlock-ci-fix`, detached at the verified remote base while preparing the patch. It does not import the 15 unrelated local-only commits.
- CI #352 / run `49686520352` is terminal **FAILURE** on exact SHA `bd9e8cea86aa4e349fce97a8ef1d4fefceca622b`: Interface 2.0, Tech Tree and Development Island vegetation failed; all six material shards and all other applicable subsystem jobs succeeded. Legacy parity and Archive Compatibility were skipped by routing, not passed. [GitHub Actions #352](https://github.com/rsvora-bit/Tideland/actions/runs/49686520352).

## Confirmed causes and scoped fixes

- **Interface:** at 1920×1080, the QA returned from settings and sent Escape, but the game did not return to `playing`; focus could remain on a settings control after it closed. The local candidate focuses the keyboard-focusable canvas on `playing`/`pause` transitions.
- **Tech Tree:** CI closed the workbench, then attempted the next recipe while the game had entered `pause`; Playwright reported the recipe hidden. The observed cause was a Chrome focus/Pointer Lock handoff: a duplicate or delayed unlock after overlay closure was interpreted as a player-requested pause. Intentional transition releases now use a bounded 750 ms guard; overlay returns do not immediately request Pointer Lock again. The QA asserts focused gameplay, no pause and no relock.
- **Vegetation:** the run passed its matched captures and final reset assertions, then the 48-minute QA step was terminated. No vegetation assertion failure was observed. Workflow-only budget is now 65 minutes for the job and 58 minutes for its QA step; assertions are unchanged.

## Local validation on this scoped candidate

- Focused Pointer Lock/Input tests: **7/7**.
- Full unit suite: **783/783 tests, 91 files**.
- `npx tsc --noEmit`: pass.
- QA build (`VITE_TIDELAND_QA=1 npm run build`): pass; existing Vite chunk-size advisory.
- Production build (`VITE_TIDELAND_QA=0 npm run build`): pass; same existing advisory.
- Production QA-bridge exclusion using the required preview-server wrapper: pass, no console/page errors.
- QA script syntax, `git diff --check`, workflow YAML parse and timeout values (65/58): pass.
- Metal browser on Apple M5 confirmed `ANGLE (Apple, ANGLE Metal Renderer: Apple M5, Unspecified Version)`. The workbench-return regression assertion passed, as did research, recipe unlock, save and reload assertions. Full Tech Tree reached 19 passing assertions, then Chromium was closed by the local runner at 30 seconds during reload/crafting (`Target page, context or browser has been closed`). This is **incomplete**, not a pass and not a game assertion failure.
- After commit `4bb7b79`, an exact-SHA QA build ran a focused headless Chrome transition smoke using the real Apple M5 Metal renderer. It opened a normal world and workbench, closed Tech Tree and workbench, then confirmed `screen=playing`, canvas focus, `pointerLockElement=null`, `input.locked=false`, `gameplayMouseActions=0`, and zero console/page errors. This verifies the targeted transition but does not replace full Tech Tree or Interface suites.
- No full Interface 2.0 suite completed locally. A previous targeted Metal smoke passed pause/settings/resume, inventory and workbench return with canvas focus, unlocked mouse and zero page errors, but it was built from a dirty local SHA and is supporting evidence only.

## Changed files

- `.github/workflows/tideland-ci.yml` — vegetation timeout budgets only.
- `src/app/GameApp.ts` — transition unlock/focus handling.
- `src/input/IntentionalPointerUnlock.ts` — bounded transition guard.
- `tests/unit/player/intentional-pointer-unlock.test.ts` — guard regressions.
- `scripts/qa/tech-tree/tech-tree-qa.mjs` — pointer/focus trace and focused return assertion; original checks retained.
- `docs/worklog/2026-12-15/RESUME-CHECKPOINT.md` — current recovery note.
- `docs/worklog/2026-12-16/STATUS.md` — this task list and evidence summary.

No changes to main, tags, releases, saves, public version or release metadata. Local commit `4bb7b79` is not pushed yet.

## Next actions

1. Recheck `git ls-remote origin refs/heads/dev/v0.18.0-living-world` and active required CI.
2. Push commit `4bb7b79` by normal fast-forward only if the remote remains at the reviewed base.
3. Verify that CI starts for the exact new SHA; do not claim its still-running checks as pass.
4. Once CI validates the fix, resume remaining CP03–CP08 work. Do not treat pending owner visual/manual approval as engineering completion, and do not publish v0.18.0.
