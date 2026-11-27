# Hillclimb

**You own the metric and the honesty of the experiment. Subagents make the attempts.**

Use this to improve one measurable thing against a target, over many attempts. One change, one measurement, keep or revert. Never stack changes you have not measured, and never claim a win from reading code.

1. Understand the workload before you pick the metric. Name what can move the result: data size, history, state, concurrency. Pick a case that reproduces the user's complaint. If none does, fix the reproduction first.
2. Fix one metric, the direction that counts as better, and a stop rule that pairs a target with a minimum number of attempts, so one lucky early result cannot end the run. Use the user's numbers when they gave them.
3. Build the measurement. Run cases that should differ and confirm it tells them apart. Check it with `tools/benchmark-checklist.md`. Make it print its error count and a count of the work done. Then freeze it: one command, sampled enough to clear the noise, reported as a median.
4. Record the baseline and a passing run of the tests that must keep passing.
5. Open a log with `tools/decision-log.md`, one row per attempt. Read it before each attempt.
6. Loop, one hypothesis per round. Each hypothesis names a mechanism, such as "this blocks first paint because", not "try caching something".
   - Hand the change to a subagent with a tight brief. With several independent hypotheses, give each its own worktree, where the project's rules allow one.
   - Measure before and after with the frozen measurement. Run the tests.
   - Keep the change only when the metric moves past the noise and the tests pass. Otherwise revert it in full.
   - One unit of change per accepted fix. Log the row either way.
7. On a plateau, change category, combine near misses, or reread the source. Correctness and simplicity outrank the number. Revert a win that breaks behavior.
8. Stop when the stop rule is met, or when the ideas left are not worth their cost. Never relax the stop rule to meet it.
9. Run `playbooks/evidence-and-pr.md`.

**Reply:** the metric and target, baseline to final with the percentage, attempts kept and reverted, each accepted fix on one line, the log path, and the best idea you did not try.
