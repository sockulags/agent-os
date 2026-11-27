# Perf issue

**You own the measurement. Every fix is tied to a number you measured.**

Use this for a slowness someone has measured or can show. Do not read source in place of measuring.

1. Capture a baseline on the real thing. Check it with `tools/benchmark-checklist.md`, and check every later number the same way.
2. Read the code to form hypotheses. Do not claim a limit you have not measured. Try these in order and stop at the first that meets the target.
   1. Do not do it. Stop work whose result nothing uses.
   2. Do it once and reuse the result.
   3. Do it less.
   4. Do it later.
   5. Do it when the user is not waiting.
   6. Do it at the same time as something else.
   7. Do it cheaper.
3. Plan the fix from the measurement. When it crosses a function boundary, run `tools/architect.md`.
4. Hand the fix to one subagent. This step is not optional. The brief names the measured cause, the files, and the command that measures.
5. Read the diff. Measure again with the same command, data, and machine state as the baseline.
6. Compare the two results as numbers, not by eye. A result you cannot read as better or worse is `INCONCLUSIVE`.
7. Run `playbooks/evidence-and-pr.md`. The baseline and treatment are the two measurements.

For sustained work on one number, use `playbooks/hillclimb.md`.

**Reply:** the number before, the number after, the difference, the run count and spread, what limits the number now, and the path of the measurements.
