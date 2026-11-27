# Decision log

Produces a log with one row per decision, so a person can review a long run afterwards.

Use it for a run the user reviews later, and for any loop.

1. Keep one file: `.agent-os/evidence/<short-name>/decisions.tsv`. The evidence folder ignores itself in git.
2. Add a row with the script, which is two folders above this file's folder: `node <plugin>/scripts/decision-log.mjs <file> <phase> <decision> <why> <evidence> <result>`.
3. Log a decision, not every action: a choice between two ways, a unit finished with its check result, a change of approach, a revert, a blocker. In a loop, one row per round.
4. Write each cell the way you would tell a colleague. The evidence cell is a pointer: a commit, a `file:line`, a capture path. Never a paragraph.
5. Never edit or delete a row. A wrong call gets a new row that replaces it.
6. Before you hand back, read the log against what happened. Add a row for a choice that shaped the work and is missing. Add a row that corrects one whose claim was wrong.
7. Start a fresh subagent to read the log and flag what the user should look at: a decision with weak evidence, a check that was claimed and not run, a choice that looks risky.

Returns: the log path, and a list of the rows the user should look at first.
