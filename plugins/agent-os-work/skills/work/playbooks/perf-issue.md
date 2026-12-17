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
3. Change the measured cause per `principles/verifiable-units.md`. Repeat the command with the same data, warmup and machine state. Record sample count and spread.
4. Compare the two captures as numbers, not by eye. A result you cannot read as better or worse is `INCONCLUSIVE`.
5. When several attempts are needed, continue with `playbooks/hillclimb.md`. Otherwise run `playbooks/evidence-and-pr.md` with both measurements.

Hands over: the measurement command and the baseline, to `playbooks/hillclimb.md` when the target needs many attempts.

**Reply:** the number before, the number after, the difference, the run count and spread, what limits the number now, and the path of the measurements.
