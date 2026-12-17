# Converge on the target

When: a planned rewrite or migration with named phases.

Aim at the end state. Do not write compatibility code only to keep every intermediate step smooth, because that code tends to stay.

Say in the plan where the code may be broken between phases, and keep that breakage scoped and reversible. Keep the checks for the area you are changing running throughout. At the end, run the full static and runtime checks on the result.

Use this only when the phases are written down. It does not cover an ordinary change.

The test: does every line you added still belong in the code when the migration is finished?
