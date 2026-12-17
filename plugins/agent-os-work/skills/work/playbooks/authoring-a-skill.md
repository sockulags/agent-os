# Authoring a skill

**You own the file's voice. Keep only words that change what an agent does.**

Use this to write or change a playbook, a tool, or a principle in this package, or a project's verify skill.

1. Start from a failure you observed, not from an idea. Name the run where an agent did the wrong thing.
2. Write the file in the form its kind requires, per `writing-contract.md`. Read two existing files of the kind first. Tell the agent what to do. Give a reason only when the rule looks arbitrary without one. Point at another file by path. Do not restate it. When the rule could be a script or a lint, build that instead.
3. Name the new file from the place that should lead to it: a journey, a step, or a trigger.
4. Run the lint in `scripts/lint-contract.mjs`. It must pass. Then run the file once on a real task. A file that never ran is listed as written, not built.

Hands over: the file, to `playbooks/eval.md` when it changes a file that already works.

**Reply:** what the file makes an agent do, the failure it answers, the lint result, and the run that proved it.
