# Failing test first

Produces a test that fails for the defect before the fix, and passes after it.

Use this only when a cheap test can show the defect. Prefer no new test to a bad one. A bad test mostly tests mocks, depends on timing, or needs heavy setup for a small fix.

1. State the behavior that is intended, the behavior now, and the smallest way to see the difference.
2. Pick the closest existing test file for that code. Add to it. Do not build a new harness for one case.
3. Write the smallest test that would have caught the defect. It states the intended behavior. It does not mirror the current code.
4. Run it before any fix. It must fail, and for the reason you diagnosed. If it passes or fails for another reason, fix the test first.
5. Make the fix.
6. Run the test again. It must pass.

Never change a test to match wrong behavior. Never weaken an assertion unless the intended behavior changed.

When no test is practical, use the closest check that can be rerun: a script, a command, a capture.

Returns: the test, its output before the fix, its output after, and the reason when no test was written.
