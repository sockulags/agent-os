# Proportional testing

Produces the smallest set of tests that still guards the changed behavior, and the list of tests to run for it.

Read `principles/test-behavior.md` first.

1. Name the behavior the change alters and what else it could break.
2. Search the existing tests for that behavior.
3. Name the regression a new test would catch that the existing tests, the types, and the lint would not. When you cannot name one, write no test.
4. Extend an existing case or table before you add a file. Use the cheapest level that proves the behavior.
5. Decide whether the test is evidence for this change or a guard that stays. Commit it only when it protects behavior a caller can observe and would survive a refactor that keeps that behavior. Otherwise run it, save its output as evidence, and do not commit it.
6. Judge each test in a file you touch by two imagined edits. Break the behavior, and the test must fail. Change only the internals, and the test must still pass. Rewrite a test that fails either edit. Delete it when another test already protects the behavior, and name each deleted test with its reason.
7. Leave a touched test file no worse. Merge cases that test one rule into one table. Name a test by the rule it protects.
8. Run the new test and the tests of the code the change reaches. Run more only when shared code changed or the reach is unclear.

For a defect, `failing-test-first.md` gives the order. Do not write a test per function, branch, or file. This tool never removes a check the project's pipeline requires.

Returns: the tests added, changed, and deleted with a reason each, the tests that were run, and their output.
