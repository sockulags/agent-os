---
description: Find what had to be fixed again and which features brought bugs with them.
---

# Finding recurring bugs

Some bugs are fixed more than once. Others arrive with a new feature and surface weeks later. The history shows both, if someone reads it.

> Which bugs do we keep fixing in this repository?

<History />

## What you get

A short list of patterns, ordered by what they cost you. Each has the commits behind it, the days between change and fix, and the one action most likely to stop the next one. The agent prefers a test, a type or a CI check over a written reminder.

It keeps two kinds apart.

- **Fixed again.** A fix that had to correct an earlier fix.
- **Caused by a new feature.** A fix that corrected something a feature brought in.

## How it finds them

A small script reads the Git history and lists every fix next to the earlier commits whose lines it changed. That is only a lead. The agent then reads both changes, and the pull request when there is one, and drops typos, renames and planned follow-ups.

The script changes nothing. You can run it yourself from any repository, using the folder where the skill is installed.

```sh
node ~/.claude/skills/find-recurring-bugs/scripts/history.mjs --since "6 months ago"
```

| Option | Use it to |
|---|---|
| `--since <date>` | Choose how far back to look. The default is 12 months |
| `--after <commit>` | Continue from an earlier audit |
| `--fix <regex>` | Recognize fixes by your own wording, such as `^KORR-` |
| `--limit <number>` | Read at most this many fixes. The default is 200 |

## Do it again later

Proven patterns go into [traps.md](/guide/project-notes#traps-md) together with the commit the audit reached. The next one starts there, and checks whether the earlier lessons held.

::: info What the history cannot show
A fix is recognized by its commit message, in English or Swedish. Vague messages and squashed work hide bugs, and a bug that was never fixed leaves no trace.
:::
