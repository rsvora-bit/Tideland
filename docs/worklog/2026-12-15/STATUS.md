# Tideland v0.18.0 afternoon status — 2026-12-15

Canonical branch: `dev/v0.18.0-living-world`
Latest verified remote SHA: `a61afb9d77ea222a9d31ebc65e3817c88b94edd4`
Local prep branch: `codex/cp05-integrated-prep` at `491a1eab5fbfd7d71311e66bc7155e8032fb2337` (two local documentation commits ahead).
Remote CI #349 for `a61afb9` is still running; do not push another commit until required jobs finish.

## Checklist

- [x] CP03 CI #345 telemetry assertion corrected; exact-SHA CI #346 passed.
- [x] CP04 opt-in terrain tiling parity QA passed 12/12 on Apple M5 / ANGLE Metal; original renderer remains default. CI #348 passed after a docs-only whitespace correction.
- [x] CP05 decoded texture-memory estimate correction integrated in remote `a61afb9`; full local suite/build and focused material checks passed.
- [x] CP03 three-seed headed vegetation/culling/harvest QA passed for 731942, 314159 and 42 on exact source build `a61afb9`; zero browser/WebGL errors.
- [x] CP03 geometry-candidate visual evidence recovered into a small local approval gallery; candidate assets remain isolated pending Roman's review.
- [x] CP03 canopy shadow behavior probed on Apple M5; no change justified. Findings and limitations recorded in `CP03-CANOPY-SHADOW-PROBE.md`.
- [x] CP08 manual Pointer Lock procedure recorded; automated host's `WrongDocumentError` remains a manual gate.
- [ ] CI #349 required Development Island world and six material jobs still running; evaluate before pushing local documentation commits.
- [ ] CP03 AI LOS/save-reload parity, dedicated canopy-shadow prototype, impostor pilot and owner visual approvals remain open.
- [ ] CP06–CP08 remaining roadmap scope has not been completed; CP09 remains excluded.

## Evidence

- CP03 three-seed QA: `docs/worklog/2026-12-15/CP03-THREE-SEED-QA.md`; raw evidence under `outputs/day-sprint/2026-12-15/cp03-three-seed-metal/`.
- CP03 visual candidate gallery: `outputs/day-sprint/2026-12-15/cp03-vegetation-approval-gallery/index.html`.
- CP03 canopy shadow probe: `docs/worklog/2026-12-15/CP03-CANOPY-SHADOW-PROBE.md`; raw evidence in `/tmp/tideland-cp03-canopy-on-off/`.
- CP08 manual gate: `docs/worklog/2026-12-15/CP08-POINTER-LOCK-MANUAL.md`.
- CP04 route evidence: `/Users/romansvora/.codex/worktrees/v018/Tideland-cp04-prep/outputs/day-sprint/2026-12-15/terrain-clean-f014e69/`.

## Next actions

1. Recheck CI #349 run `49556960636` (https://github.com/rsvora-bit/Tideland/actions/runs/49556960636).
2. If all required jobs conclude success and remote HEAD remains `a61afb9`, push the local doc commits `dd41049` and `491a1ea` by normal fast-forward; otherwise diagnose the run before integrating.
3. Continue CP03 with a matched, canopy-only shadow prototype only if the harness can isolate it; otherwise move to a separately testable CP03/CP07 task.
4. Preserve candidates as experiments until Roman's visual approval. Do not start CP09 or publish a release.
