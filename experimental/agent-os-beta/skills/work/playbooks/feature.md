# Feature

**You own the design and the proof. A subagent writes the code. You review every line it returns.**

Use this for new or changed behavior.

1. Read the code the change touches. Use `tools/how.md` when more than two files are involved.
2. Decide the shape before any logic: the types, who owns each piece of state, and what callers need to know. The entry's triggers for code apply here. When the shape that is easier to build is worse to use, take the one that is better to use, per `principles/experience-first.md`. When the change adds a command, a lifecycle step, or a loop that can crash, restart, or be retried, make it safe to run again, per `principles/idempotent-operations.md`.
3. Write four lines before you delegate. Keep a line that does not apply and say why.
   - What must be done first, before anything else can start.
   - What can be done in parallel because it touches different files.
   - What state two workers would share. Give each its own, per `principles/separate-shared-state.md`.
   - The smallest split that is safe. One worker is a valid answer.
4. Hand the code to one subagent. This step is not optional, also for a small change. The author of code does not see its own mistakes, and you are the reviewer. The brief names the files, the shape from step 2 per `principles/model-the-domain.md`, the behavior that must not change, and the check that decides done. Read the whole diff the subagent returns. Run the check yourself. Send what is wrong to a fresh subagent with the first brief and the first report.
5. Check the behavior on the real thing with the project's verify skill, not only through tests.
6. Order the work in units that could each be one commit, per `principles/verifiable-units.md`: removals first, then the new shape, then what follows from it.
7. Run `playbooks/evidence-and-pr.md`.

Hands over: nothing. `playbooks/evidence-and-pr.md` in step 7 ends the journey.

**Reply:** what was built, the shape you chose and what you rejected, the four lines from step 3, the verdict per claim, and the decisions the user can reverse.
