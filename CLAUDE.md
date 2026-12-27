# Claude Code instructions

Read [AGENTS.md](./AGENTS.md) for the canonical project rules and agent responsibilities. Consult [workflow rules](./docs/WORKFLOW-RULES.md) and the [v0.20.0 plan](./docs/V0.20.0-WORLD-SURVIVAL-OVERHAUL-PLAN.md) for the assigned work. Historical reports are snapshots.

- Verify the current development HEAD and local changes before editing. Coordinate writes with other agents; preserve their work.
- Use isolated worktrees for assigned prototypes. Push only when authorized, to the canonical development branch after checking for divergence.
- Keep experimental assets and QA hooks opt-in. Validate production exclusion, relevant tests and actual in-game visuals. Record Blender sources and asset provenance.
- Report measured results and limitations honestly. Keep hardware measurements separate by platform.
- Credit actual contributions with a `Co-authored-by` trailer as described in AGENTS.md. Do not rewrite history.

## Continuing in a new chat

Read [the shared handover](docs/CHAT-HANDOVER.md) on the active development branch, then verify its snapshot against current HEAD and relevant CI. After each coherent package, update the handover and the task worklog with exact evidence and remaining decisions in the next authorized commit. This applies to Claude chat reviews as well as Claude Code; a chat without write access should provide the update to the owner or assigned writer.
