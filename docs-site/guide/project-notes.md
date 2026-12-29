# What is kept in your repository

The skills are short because the knowledge belongs to each project. Two files hold it.

| File | Holds |
|---|---|
| `.agent-os/verify/verify.md` | How to start the project, how to check it and what a good result looks like |
| `.agent-os/traps.md` | One line for each thing that breaks without warning |

You do not need to create or maintain them. When a task shows that a line is wrong, the agent corrects it in the same change. It adds a line only for something the next person would otherwise have to discover again, so most changes add nothing.

A trap says where it is, what breaks, how to check it and where that is shown.

```markdown
- `src/export.ts`: finance imports this file by column position. Add new columns last. Check with `npm test -- export`. Source: a1b2c3d.
```

A trap is removed when a test or the code itself prevents the mistake. A rule that must never be broken belongs in CI or a repository hook, because text only advises.
