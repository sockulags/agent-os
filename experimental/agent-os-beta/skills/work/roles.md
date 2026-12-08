# Roles

A subagent has one role. The entry names the role in the brief and passes the model for it. A project or a user changes a line here.

| Role | Does | Changes | Model level | Model to pass in Claude Code |
|---|---|---|---|---|
| coordinator | Owns the goal, the design, and the proof. The main session | Briefs, the run log, the report | The strongest the user runs | none, it is the session |
| reader | Reads in bulk: code, transcripts, captures, logs | Nothing | The cheapest | `haiku` |
| builder | Writes the code for one unit | Code and tests, in its own worktree when the project allows one | The strongest, set by the user | `opus` |
| verifier | Runs the project's verify skill, records the video, runs the checks | The evidence folder only | The cheapest that can drive the app | `haiku`, and `sonnet` when the app needs a login or several steps |
| reviewer | Judges a change it did not write | Nothing | The strongest | `opus` |
| judge | Scores blind candidates in `playbooks/eval.md` and `tools/arena.md` | Nothing | A different model than the candidates | one the candidates did not run on |

- Pass the model in the call that starts the subagent. With no model in the call, the host picks one, and for a builder that has been its strongest. In Claude Code, the hook refuses an `Agent` or `Task` call inside a run that names no model, except a fork, which runs on the session's model.
- When the user's own instructions name a model for a role, pass that one in place of the table's.
- In another host whose subagent call takes no model, say so in the reply and name the role only.
- A fix round goes to a fresh subagent with the first brief, every later instruction, and the earlier report.
- The hook writes each subagent's role and the model it really ran on in the run's line in `~/.agent-os/runs.jsonl`, and whether the call named a model. Change a line here from what those lines show.
