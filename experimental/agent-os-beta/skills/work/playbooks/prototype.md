# Prototype

**You own the decision, not the code. The prototype is thrown away. The real build follows another playbook.**

Use this to settle a design or behavior question by running something. This is the one playbook where speed beats polish. No tests, no abstractions, no production framework.

1. Name the decision the prototype exists to make: which layout, which interaction, which timing, which approach. With no decision to make, stop and use `playbooks/feature.md`.
2. Write down the observation that would settle it and a limit on the effort, before you build.
3. Build in a scratch folder outside the production code. For a screen, use plain HTML or the lightest thing that renders the idea. For behavior or timing, use the smallest script that exercises the question.
4. When you compare alternatives, put them behind one switch with the same data and a label on each. Read `principles/compare-prototypes.md`. Offer a variant the user did not ask for when you see one.
5. Observe the thing you are deciding. Capture each variant of a screen. Print the output or the timing for behavior. Here the observation is the test.
6. Stop when the evidence settles the question or the limit is reached. An unsettled question stays open. Say what is still unknown.
7. Present the variants, what each one costs, and your recommendation. A choice about what the product does stays with the user.

No commit, no pull request, no report from `playbooks/evidence-and-pr.md`. The real build starts with the chosen direction.

**Reply:** the variants, what you observed for each, your recommendation, and the scratch path. Say plainly that the prototype is thrown away.
