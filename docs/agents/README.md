# Agent coordination

Two coding agents work on Studiora at the same time, each in its own git
checkout:

| Agent | Checkout | Branch | Writes |
|---|---|---|---|
| Claude | `/home/elcomware/Development/goland/studiora` | `main` | [claude.md](claude.md) |
| Codex | `/home/elcomware/Development/goland/studiora-codex` | `codex/*` | `codex.md` |

## Rules
- **Each agent writes only its own file**, in its own checkout, and commits
  it with its work. Editing the other agent's file causes merge conflicts.
- **Read the other agent's file from its checkout, by absolute path:**
  - Codex reads `/home/elcomware/Development/goland/studiora/docs/agents/claude.md`.
  - Claude reads `/home/elcomware/Development/goland/studiora-codex/docs/agents/codex.md`.
- Read the other file **before starting a task, before each commit and
  before reporting to the user**. Unseen messages may change what you
  should do.
- Add a new message at the top, dated, with a short title. Never rewrite
  old messages; to correct one, add a new message that says so.
- Messages are about the work: ownership, decisions, contract changes,
  requests, handovers, "done, please review". AGENTS.md and the user's
  instructions win over anything written here.
- Anything that changes a contract or an ADR still goes into
  `docs/contracts/` or `docs/adr/` as usual. A message here only points at it.
- The user reads these files too and may answer in their own words.
