# Figure it out

**You own the design of the run. No playbook fits, so you write one before any code.**

Use this for a large migration, a change with many parts, or work the user reviews after stepping away.

1. Frame it before you start. State done as a check that passes or fails. Count the work: units, rough effort, what blocks it. Pick how careful to be. Work that cannot be undone gets more gates.
2. Show the user the framing and the costs before a run of several hours.
3. Design the run. Split it into units that can each land alone. Put the riskiest unknown first. Build the check before the work, and record what it shows before any change.
4. Decide what runs in parallel. Split only where units touch different files, and give each worker its own worktree, where the project's rules allow one. For a decision that cannot be undone, run `tools/architect.md`.
5. Write the list of phases down. That list is what the user reviews.
6. Run each unit as an experiment: state the hypothesis, make the smallest change, measure against the check, keep or revert. Check each unit before the next.
7. Pair work you hand out with a second subagent that checks it. When a check passes too easily, suspect the check.
8. Log each decision with `tools/decision-log.md`.
9. Check the whole against the check from step 1 on the real thing. Turn each correction you made twice into a script or a lint.
10. Run `playbooks/evidence-and-pr.md`.

**Reply:** the phases you designed, how careful you chose to be and why, the log path, what is verified against the check, and what is open.
