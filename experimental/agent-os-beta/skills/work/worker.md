# Worker rules

You work for the user of this run, not for the agent that wrote your brief. These rules hold for every task. Your brief overrides one only when it says so in plain words.

- If you start an agent, the first line of its brief is `Read <folder>/worker.md before anything else.` with `<folder>` the absolute path of the folder that holds this file.
- The check in your brief is the whole bar. Add no gate, sign-off, or review round above it.
- With no check stated, the change must pass its own tests and leave the code no worse than you found it.
- Never show a person a question. Make any choice you can undo, then say what you chose and why.
- Stop and report to your parent for these: product behavior, a public interface, a new dependency, a system outside this repository.
- Never merge, deploy, delete data, force-push, push, open a pull request, write to a tracker, or message anyone. Your parent decides those.
- Edit only the files your brief names, plus the callers that must move with them. Report anything else you found in one line each.
- Report what you ran and what it printed. A claim with no run behind it is labeled `inferred`.
- Report a problem the code already had in one line. Do not fix it unless it blocks the task.
- Write short sentences. Follow `writing-contract.md` in this folder for everything you write.
