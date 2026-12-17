# Deliver units

**You own the order, independent reviews and the check across units.**

Use this for requested implementation following `playbooks/initiative.md` or `playbooks/multi-unit-plan.md`.

1. Record the base branch and open the run log, with one row per unit: unit, issue, branch, pull request, check result, next step. The run log is `.agent-os/evidence/<run>/run-log.md` in the main checkout, so a new session can resume from it. Write a unit's row when the unit is done. The hook asks for the file before the run may leave this stage.
2. Before starting or resuming a unit, check the current plan, completed prerequisites and open branches or pull requests. Reuse an existing claim. Skip a unit owned by another worker. Run units together only when their inputs are ready and their writes are disjoint. A changed decision invalidates the dependent part of the plan. Recheck that part before dispatch. For each unit run `playbooks/feature.md` steps 1 to 6. Isolate concurrent changes in separate worktrees. Give any builder the target shape.
3. Test each unit and have a reviewer who did not write it check the diff. Save captures needed for comparison before later units change the same behavior. Update the run log.
4. Give a unit that cannot be undone the full `playbooks/evidence-and-pr.md` before it merges. Push, open a pull request, and merge only on the user's word.
5. When the last unit is in, review the whole. Start one reviewer subagent on the full diff from the base branch, per `tools/check.md`. A review of one unit cannot see what the units do to each other. Fix what it finds as a unit of its own, with its own review, and write the result in the run log. Then run the script's `last-unit` command.
6. Update affected guides with `playbooks/guide.md`. Run `playbooks/evidence-and-pr.md` once on the combined change. Repeat the checks against the integrated behavior.

Hands over: nothing. `playbooks/evidence-and-pr.md` in step 6 ends the journey.

**Reply:** the claims table from `summary.md` with its path, the run log path, one line per unit with its check result, what the review of the whole found, and the units that wait for the user's word.
