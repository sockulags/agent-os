# Perf issue

**You own the measurement. Every fix is tied to a number you measured.**

Use this for a slowness someone has measured or can show. Do not read source in place of measuring.

1. Capture a baseline on the real thing with the project's verify skill. Check it with `tools/benchmark-checklist.md`, and check every later number the same way. Explain each number before you trust, report, or act on it, per `principles/explain-the-number.md`.
2. Read the code to form hypotheses. Do not claim a limit you have not measured. Try these seven mantras in order, cheapest first, and stop at the first that meets the target:
   - Do not do it. Stop work whose result nothing uses.
   - Do it once and reuse the result.
   - Do it less.
   - Do it later.
   - Do it when the user is not waiting.
   - Do it at the same time as something else.
   - Do it cheaper.
3. Plan the fix from the measurement. Hand it to one subagent. This step is not optional. The brief names the measured cause, the files, and the command that measures. Read the diff. Measure again after each attempt with the same command, data, and machine state as the baseline, per `principles/verifiable-units.md`.
4. Compare the two captures as numbers, not by eye. A result you cannot read as better or worse is `INCONCLUSIVE`.
5. Run `playbooks/evidence-and-pr.md`. The baseline and treatment are the two measurements.

Hands over: the measurement command and the baseline, to `playbooks/hillclimb.md` when the target needs many attempts.

**Reply:** the number before, the number after, the difference, the run count and spread, what limits the number now, and the path of the measurements.
