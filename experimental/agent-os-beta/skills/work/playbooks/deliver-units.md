# Deliver units

**You own the order, the run log, and the evidence for the whole. Subagents build and review each unit.**

Use this when the user said yes to a plan from `playbooks/initiative.md` or `playbooks/multi-unit-plan.md`.

1. Record the base branch and open the run log, with one row per unit: unit, issue, branch, pull request, check result, next step. The run log is `.agent-os/evidence/<run>/run-log.md` in the main checkout, so a new session can resume from it. Write a unit's row when the unit is done. The hook asks for the file before the run may leave this stage.
2. For each unit in order, run `playbooks/feature.md` steps 1 to 6 in the unit's own worktree. Put the unit's target shape in the builder's brief.
3. End each unit with its tests and a review by a subagent that did not write it. Write one line in the run log. Give no verdict and capture no images for the user.
4. Give a unit that cannot be undone the full `playbooks/evidence-and-pr.md` before it merges. Push, open a pull request, and merge only on the user's word.
5. When the last unit is in, review the whole. Start one reviewer subagent on the full diff from the base branch, per `tools/check.md`. A review of one unit cannot see what the units do to each other. Fix what it finds as a unit of its own, with its own review, and write the result in the run log. Then run the script's `last-unit` command.
6. Run `playbooks/guide.md` for each reader the finished work changes something for. Then run `playbooks/evidence-and-pr.md` once on the last commit. When the units touched the UI, its one video shows the app on the project branch and every UI change the units made. Its claims test every unit's requirements again.

Hands over: nothing. `playbooks/evidence-and-pr.md` in step 6 ends the journey.

**Reply:** the claims table from `summary.md` with its path, the run log path, one line per unit with its check result, what the review of the whole found, and the units that wait for the user's word.
