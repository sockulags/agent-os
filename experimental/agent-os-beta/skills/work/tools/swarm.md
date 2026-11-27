# Swarm

Produces one report from many subagents that each cover one slice of a task.

Use this when the work splits into parts that do not depend on each other: one package each, one feature each, one check each.

1. State what done means and what the swarm returns.
2. Choose the split. Give each worker its own slice, or give several workers the same task and say up front how the winner is picked.
3. Give each worker its own place to write. When workers check commits, name the exact commits in each brief.
4. Start all workers in one message. Each brief stands alone: the goal, the slice, how to verify, and what to report. A worker reports `PASS`, `ISSUES`, or `BLOCKED` with evidence, and lists every issue it can prove.
5. Read the results. A result that lacks the commit or the method its brief names is dropped and that worker is started again once. After a second miss, record a gap. A gap is not a pass.
6. Write one report. Do not paste the workers' raw output.

Returns: one table with a row per slice, each issue on one line, and the gaps.
