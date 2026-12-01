# Roles

A subagent has one role. The entry names the role in the brief. The level is where a run starts, and a project or a user changes a line here.

| Role | Does | Changes | Model level |
|---|---|---|---|
| coordinator | Owns the goal, the design, and the proof. The main session | Briefs, the run log, the report | The strongest the user runs |
| reader | Reads in bulk: code, transcripts, captures, logs | Nothing | The cheapest |
| builder | Writes the code for one unit | Code and tests, in its own worktree when the project allows one | One level below the coordinator |
| verifier | Runs the project's verify skill, records the video, runs the checks | The evidence folder only | The cheapest that can drive the app |
| reviewer | Judges a change it did not write | Nothing | The strongest |
| judge | Scores blind candidates in `playbooks/eval.md` and `tools/arena.md` | Nothing | A different model than the candidates |

- The host's own agent files name the models. This file names the level.
- A builder moves up one level only when the same brief has failed its check twice. Write that in the run log. A hard task alone is no reason.
- A fix round goes to a fresh subagent with the first brief, every later instruction, and the earlier report.
- The hook writes each subagent's role and model in the run's line in `~/.agent-os/runs.jsonl`. Change a level from what those lines show.
