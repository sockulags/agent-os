# Authoring a skill

**You own the file's voice. Keep only words that change what an agent does.**

Use this to write or change a playbook, a tool, or a principle in this package, or a project's verify skill.

1. Read `writing-contract.md`. Read two existing files of the kind you are writing.
2. Start from a failure you observed, not from an idea. Name the run where an agent did the wrong thing.
3. Write the file in the form its kind requires. Tell the agent what to do. Give a reason only when the rule looks arbitrary without one.
4. Point at another file by path. Do not restate it.
5. Name the new file from the file that should lead to it: the entry's table for a playbook, a playbook step for a tool.
6. Run the lint in `scripts/lint-contract.mjs`. It must pass.
7. Run the file once on a real task. A file that never ran is listed as written, not built.
8. For a change to a file that already works, test it with `playbooks/eval.md` before you keep it.

When what you want to say could be a script, a lint, or a hook, build that. Read `principles/encode-the-lesson.md`.

**Reply:** what the file makes an agent do, the failure it answers, the lint result, and the run that proved it.
