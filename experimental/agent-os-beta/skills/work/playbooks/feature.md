# Feature

**You own the design and the proof. A subagent writes the code. You review every line it returns.**

Use this for new or changed behavior.

1. Read the code the change touches. Use `tools/how.md` when more than two files are involved.
2. Name the data shape before any logic: the types, who owns each piece of state, and what callers need to know. Read `principles/data-shape-first.md` and `principles/redesign-from-the-requirement.md`. When the change crosses a function boundary, run `tools/architect.md`.
3. Write four lines before you delegate. Keep a line that does not apply and say why.
   - What must be done first, before anything else can start.
   - What can be done in parallel because it touches different files.
   - What state two workers would share. Give each its own, per `principles/separate-shared-state.md`.
   - The smallest split that is safe. One worker is a valid answer.
4. Hand the code to one subagent. This step is not optional, also for a small change. The author of code does not see its own mistakes, and you are the reviewer. The brief names the files, the shape from step 2, the behavior that must not change, and the check that decides done.
5. Read the whole diff the subagent returns. Run the check yourself. Send what is wrong to a fresh subagent with the first brief and the first report.
6. Check the behavior on the real thing, not only through tests. `principles/prove-it-works.md` says what counts.
7. Keep the change in units that could each be one commit: removals first, then the new shape, then what follows from it.
8. Run `playbooks/evidence-and-pr.md`.

**Reply:** what was built, the shape you chose and what you rejected, the four lines from step 3, the verdict per claim, and the decisions the user can reverse.
