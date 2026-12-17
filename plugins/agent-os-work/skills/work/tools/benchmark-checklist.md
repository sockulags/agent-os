# Benchmark checklist

Produces a verdict on a measured change.

Read the claim and the script that produced the number. Choose the section that matches the claim. Use both when claiming speed at the same quality.

## Did outcomes improve?

1. Fix the list of expected cases and rounds before counting. Match both sides by case and round. Flag missing, repeated and unexpected rows. A retry belongs to its original case.
2. Keep incomplete or ambiguous cases out of the paired result. Name them and give the denominator. A recorded failure is an outcome.
3. For each complete case, show whether both sides passed, both failed, one gained or one regressed. Count a change as stable only when every round agrees on each side. Report cases that vary within a side separately.
4. Name regressions even when the total rose. Apply the user's decision rule. Keep a result on known cases separate from a claim about unseen work.
5. Separate repairing the evidence from checking a future fix. For each gap, name the source record to recover or the smallest run that would fill it. Repeat the whole set only when the cause affects the whole set.

For an outcome claim, return the verdict, counts, affected cases and limits. Stop here unless timing also matters.

## Did the same work get faster?

Before you run anything, write the claim in the words you would publish. Note what the script times, what it counts, and what it ignores.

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
