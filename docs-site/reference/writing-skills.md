---
description: How Agent OS skills are written, for people who change them.
---

# Writing skills

This page is for contributors. The full rules are in [the maintainer guide](https://github.com/sockulags/agent-os/blob/main/.agents/skills/writing-skills/SKILL.md).

## What makes a good one

- **Name the task.** Codex may see only the name, so `find-recurring-bugs` works where `audit` would not.
- **Say when, and when not.** The description covers both.
- **Point to the repository.** Anything true for one project belongs in a file there, and the skill must work without it.
- **Leave out what the agent already does.** Every line should change its behavior.
- **Name no tool that only one host has.**

## Changing a skill

1. Edit `plugins/agent-os/skills/<name>/SKILL.md`.
2. Update its line in `README.md`, `docs-site/skills.md` and `docs-site/.vitepress/theme/skills.json`.
3. Keep at least two prompts that should start it and two that should not in [the trigger cases](https://github.com/sockulags/agent-os/blob/main/.agents/skills/writing-skills/trigger-cases.md).
4. Give a new skill an icon in `docs-site/.vitepress/theme/icons.mjs`, then run the checks.

```sh
npm run validate
npm test
```

The checks prove that the files agree. They do not show that a model picks the skill, so try the prompts in a real session too.
