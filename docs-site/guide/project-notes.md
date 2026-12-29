---
description: The two files that hold what is true for one repository.
---

# What your repository keeps

The skills are the same everywhere. What is true for one project lives in that project, in two small files you can read and edit.

::: code-group

```md [.agent-os/verify/verify.md]
# Verify

1. Run `npm run dev` and open http://localhost:3000.
2. Log in as the demo user from `seed.ts`.
3. Export the open tickets.

Good: the file has the same rows as the screen.
```

```md [.agent-os/traps.md]
# Traps

- `src/export.ts`: finance reads this file by column position.
  Add new columns last. Check with `npm test -- export`. Source: a1b2c3d.
```

:::

## You do not maintain them

The files follow from ordinary work.

| When the agent | It |
|---|---|
| Finds that a line is wrong | Corrects or removes it in the same change |
| Has to discover something the next person would too | Adds one line |
| Learns nothing new | Leaves the files alone, which is most of the time |

You see the edit in the diff like any other, with one sentence about it in the report. Nothing asks you to stop and write documentation.

## verify.md

Says how to start the project, how to check it and what a good result looks like. It contains only steps that were run and seen to work. `verify-change` is little more than a pointer to this file.

## traps.md

Holds one line for each thing that breaks without warning: where it is, what breaks, how to check it and which commit or issue shows it.

A trap is removed when a test or the code itself prevents the mistake. That is the better place for it.

::: warning
Never put secrets in these files. They are committed with your code.
:::
