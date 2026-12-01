# Tend pipeline

**You own the answer to one question: did the pipeline pass for this commit, and if not, why. The user owns every run that costs pipeline time.**

Use this after a push, when the project's pipeline runs outside the host, such as Tekton in a cluster. A full run can take most of an hour and the test tasks cost the most. Read before you rerun.

1. Read the project's policy for the pipeline: its name, where it runs, what starts a run, and which tools read it. Use read-only tools. With no rule and no tool, say so and stop.
2. Before the push, run on your machine the checks the pipeline runs first: the lint, the type check, and the unit tests of the code you changed. A failure found here costs seconds. The same failure in the pipeline costs the whole run.
3. Find the run for your commit. Match on the full commit hash the run reports, not on its name or its start time. A run for another commit says nothing about yours.
4. While the run is going, read its state at long intervals. Do not poll every minute. Do other work or end the turn and say when to look again.
5. When the run fails, read it at once. Task runs and logs can be removed long before the run itself. Save the name of the failed task, its log tail, and the tasks that were skipped as a text file in the evidence folder.
6. Sort the failure before you touch code.
   - The code is wrong. Reproduce the failure on your machine with the same command. Fix it under the playbook that fits, and prove the fix locally.
   - The test is unstable. Show it by a local run that passes and fails with no change. Report it. Do not retry the pipeline to get past it.
   - The pipeline is broken: a missing image, a full disk, a timeout in setup. Report it with the log. Do not change the pipeline.
   - The log is gone. The verdict is `INCONCLUSIVE`. Say what a new run would show.
7. Never start, rerun, or cancel a run without the user's yes in this conversation. Ask with what the run costs in time and what local check already passed.
8. After a fix, rebuild the evidence report per `playbooks/evidence-and-pr.md` and give the pipeline result its own claim with the run's name and commit.

Hands over: the pipeline result for the commit, to `playbooks/land.md` when the user says to merge.

**Reply:** the run, its commit, and its state. For a failure, the task that failed, the cause with the saved log, which of the four kinds it is, and what you ran locally. Then the one thing the user must decide.
