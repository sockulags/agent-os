# Separate shared state

When: two actors might write the same file, branch, key, or object at the same time.

First ask whether they need one shared thing or are each publishing their own fact. Give each actor its own file, key, branch, or worktree, and merge only where the state is read. Two workers writing their own field into one file still share that file.

Only when one shared target is a real requirement, enforce the order in structure: one writer, sequential phases, a lock file, compare-and-swap. An instruction to take turns is not concurrency control.

The test: can either actor finish its work if the other one is deleted?
