# Test behavior

When: you write, change, or keep a test.

A test claims something that users of the code can observe: a return value, an error, state they can read back, an effect on another system. Private helpers and the order of internal calls are not that.

Judge each test against two imagined edits. Break the behavior, and the test must fail. Change the internals and keep every result, and the test must pass. Keep the tests that do both. Rewrite or delete the rest.

Derive the expected value from the requirement, never from the code under test.

The test: does this test fail when the behavior breaks and pass when only the internals change?
