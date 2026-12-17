# Data shape first

When: before writing logic, choosing core types, or ordering scaffold work against feature work.

Name the data shape before the code that uses it. Define the core types, list how each one is read and written, and pick the structure that fits the common path. Remove duplication in the structure, not in every line.

Before two actors share state, ask what happens when the other one changes it. If the answer is anything but "nothing", give each actor its own.

Put the work that helps every later step first: shared types, tests, checks. Keep each commit to one purpose.

The test: can you state the type and its owner in one sentence before you write the first function?
