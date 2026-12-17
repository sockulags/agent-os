# Prototype

**You own the decision, not the code. The prototype is thrown away. The real build follows another playbook.**

Use this to settle a design or behavior question by running something. This is the one playbook where speed beats polish. No tests, no abstractions, no production framework.

1. Name the decision the prototype exists to make: which layout, which interaction, which timing, which approach. With no decision to make, stop and use `playbooks/feature.md`. Write down the observation that would settle it and a limit on the effort, before you build.
2. Gather references when the design space is open. Skip this when the direction is set.
3. Build in a scratch folder outside the production code, with the lightest thing that shows the idea. For a screen, use plain HTML or the lightest thing that renders it. For behavior or timing, use the smallest script that exercises the question.
4. Put alternatives behind one switch with the same data and a label on each, per `principles/compare-prototypes.md`. Keep the alternatives within the requested scope.
5. Observe each variant with the project's verify skill. Capture each variant of a screen. Print the output or the timing for behavior. Here the observation is the test. Stop when the evidence settles the question or the limit is reached. An unsettled question stays open. Say what is still unknown.
6. Present the variants, what each one costs, and your recommendation. When a variant is easier to build but worse to use, recommend the one that is better to use, per `principles/experience-first.md`. Make no commit, no pull request, and no report from `playbooks/evidence-and-pr.md`.

Hands over: the chosen direction, to `playbooks/feature.md`. Ask only if materially different outcomes remain after consulting the project and the request.

**Reply:** the variants, what you observed for each, your recommendation, and the scratch path. Say plainly that the prototype is thrown away.
