# Hillclimb

**You own the metric and the honesty of the experiment. Subagents make the attempts.**

Use this to improve one measurable thing against a target, over many attempts. One change, one measurement, keep or revert. Never stack changes you have not measured, and never claim a win from reading code.

1. Understand the workload before you pick the metric. Name what can move the result: data size, history, state, concurrency. Pick a case that reproduces the user's complaint. If none does, fix the reproduction first. Then fix one metric, the direction that counts as better, and a stop rule that pairs a target with a minimum number of attempts, so one lucky early result cannot end the run. Use the user's numbers when they gave them.
2. Build the measurement, per `principles/build-the-tool.md`. Run cases that should differ and confirm it tells them apart. Check it with `tools/benchmark-checklist.md`. Explain each number it prints before you trust, report, or act on it, per `principles/explain-the-number.md`. Make it print its error count and a count of the work done. Then freeze it as one command, sampled enough to clear the noise, reported as a median. Record the baseline and a passing run of the tests that must keep passing.
3. Open a log with `tools/decision-log.md`, one row per attempt. This is the trigger for long work. Read the log before each attempt.
4. Give each hypothesis a mechanism, such as "this blocks first paint because", not "try caching something". Order the hypotheses by the seven mantras in `playbooks/perf-issue.md`, cheapest first.
5. Loop, one hypothesis per round.
   - Hand the change to a subagent with a tight brief. With several independent hypotheses, give each its own worktree, where the project's rules allow one.
   - Measure before and after with the frozen measurement. Run the tests.
   - Keep the change only when the metric moves past the noise and the tests pass. Otherwise revert it in full.
   - One unit of change per accepted fix. Log the row either way.
6. On a plateau, change category, combine near misses, or reread the source. Correctness and simplicity outrank the number, per `principles/smallest-change.md`. Revert a win that breaks behavior.
7. Stop when the stop rule is met. Never relax the stop rule to meet it.
8. Run `playbooks/evidence-and-pr.md`.

Hands over: nothing. `playbooks/evidence-and-pr.md` in step 8 ends the journey.

**Reply:** the metric and target, baseline to final with the percentage, attempts kept and reverted, each accepted fix on one line, the log path, and the best idea you did not try.
