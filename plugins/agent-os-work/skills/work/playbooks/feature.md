# Feature

**You own the behavior, implementation and check.**

Use this for new or changed behavior.

1. Read the code the change touches. Use `tools/how.md` when more than two files are involved.
2. Name the type, its owner and what callers observe, per `principles/model-the-domain.md`. Choose the simpler interaction per `principles/experience-first.md`. For a retryable operation, repeat it after an interrupted attempt per `principles/idempotent-operations.md`.
3. Split only independent work. Isolate concurrent writes per `principles/separate-shared-state.md`.
4. Implement the change or delegate a bounded unit under the entry rules. Read the final diff and run the acceptance check.
5. Exercise the changed behavior and the adjacent behavior most at risk. Use `tools/verify-claim.md`.
6. Order the work in units that could each be one commit, per `principles/verifiable-units.md`: removals first, then the new shape, then what follows from it.
7. Run `playbooks/evidence-and-pr.md`.

Hands over: nothing. `playbooks/evidence-and-pr.md` in step 7 ends the journey.

**Reply:** what the user can do, the observed result and remaining limitations.
