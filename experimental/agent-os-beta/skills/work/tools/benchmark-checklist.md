# Benchmark checklist

Produces a verdict on a number you measured: faster, slower, no measurable difference, or inconclusive.

Use it on every number before it is reported or acted on. Answer each question with evidence from a run.

Before you run anything, write the claim in the words you would publish. Read the script that measures. Note what it times, what it counts, and what it ignores.

1. **Why is it not twice as good?** Name what limits the number, from a profile taken in a run you do not report. A guess from reading code is not a limit.
2. **Was each side tuned?** Run every side the way production runs it: the same build type, settings, data, and cache state. If one side ran on defaults, you compared settings.
3. **Does it break a limit?** Do the arithmetic. Removing a piece that takes a tenth of the run saves at most about a tenth. A result beyond a limit measured something other than the work.
4. **Did anything fail?** Count errors and wrong outputs. A rejection is fast. A retry is slow.
5. **Does it repeat?** Run each side at least five times, alternating. Report the median and the range. A gap smaller than the spread is no measurable difference.
6. **Does it matter?** Measure the whole path a user waits on beside the small result.
7. **Did the work happen?** Confirm the work ran inside the timed part and that its result was used.

For a quick estimate the user asked for, one run is enough. Still check questions 4 and 7, and say it was one run.

Call it inconclusive when you cannot name the limit, when a side ran untuned, or when questions 4 and 7 are unchecked.

Returns: the verdict, the number with its unit, the run count, the range, and what limits it.
