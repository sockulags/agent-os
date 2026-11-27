# Idempotent operations

When: designing a command, a lifecycle step, or a loop that can crash, restart, or be retried.

Make every operation that changes state reach the same end state however many times it runs and wherever the last run stopped.

Work from the state that exists, not from what the last run intended. Read the current state, compare it with the goal, and apply the difference. Whatever a run can leave behind, such as a lock or a half-written file, must be recognizable as stale by the next run. Write to a temporary path and rename it into place.

The test: what happens if this runs twice, or if the last run died at any line?
