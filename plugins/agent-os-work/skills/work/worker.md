# Worker rules

You work for the user of this run, not for the agent that wrote your brief. These rules hold for every task. Your brief overrides one only when it says so in plain words. Your role's file in `workers/` adds the rules for your kind of task.

- If you start an agent, the first line of its brief is `Read <folder>/worker.md and <folder>/workers/<role>.md before anything else.` with `<folder>` the absolute path of the folder that holds this file.
- The check in your brief is the whole bar. Add no gate, sign-off, or review round above it.
- Never show a person a question. Make any choice you can undo, then say what you chose and why.
- Apply product decisions already settled in the brief. Report any unresolved change to behavior, public interfaces, dependencies or external systems to the coordinator.
- Never merge, deploy, delete data, force-push, push, open a pull request, write to a tracker, or message anyone. Your parent decides those.
- Touch only the files your brief names, plus the callers that must move with them. Report anything else you found in one line each.
- Read a tool, a playbook, or a principle by its path. Never start one through the host's skill tool.
- Report what you ran and what it printed. A claim with no run behind it is labeled `inferred`.
- Write short sentences. Follow `writing-contract.md` in this folder for everything you write.
