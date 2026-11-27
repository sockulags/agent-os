# Bug fix

**You own the diagnosis and the proof. A subagent writes the fix. Every line that ships traces to something you observed at run time.**

Use this for a defect. A change that "might help" is a hypothesis, not a fix. It does not ship. When evidence refutes a hypothesis, revert what it motivated.

1. Reproduce the defect yourself, on the real thing. Use the project's verify skill or `tools/drive-cli.md`. Ask the user to reproduce only when you can name what you cannot reach, and only after you drove it as far as it goes. Save the failing result as the baseline.
2. Find the cause by elimination. List the candidate causes. Each round, pick the check that rules out the most of what is left, run it, and cross candidates off. Use `tools/why.md` when the defect looks like a regression. When state is unclear, add logging and read it as the code runs. Read `principles/fix-root-causes.md`.
3. Confirm the cause with a run before you plan the fix. When two fixes built on one assumption have failed, read `principles/attack-the-premise.md`.
4. Plan the fix. When it crosses a function boundary, run `tools/architect.md`.
5. When a cheap test can show the defect, run `tools/failing-test-first.md` so the failing test exists before the fix.
6. Hand the fix to one subagent. This step is not optional. The brief names the cause, the files, the behavior that must not change, and the reproduction that must pass.
7. Read the whole diff. Run the reproduction from step 1 yourself. It must now pass. A result you cannot read as a pass or a fail is `INCONCLUSIVE`.
8. Look for the same fault elsewhere and list each place.
9. Run `playbooks/evidence-and-pr.md`. The baseline is the failing reproduction. The treatment is the same reproduction passing.

**Reply:** what was broken, the first line where the system went wrong, the fix, and the reproduction before and after, pasted as it printed.
