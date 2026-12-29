# Agent OS

[Documentation](https://sockulags.github.io/agent-os/) · [Changelog](docs-site/changelog.md)

A few short skills for Claude Code, Codex and Antigravity. They plan a change, build it with proof,
and treat old code with care. There are no hooks, no logs and no commands to remember. Write what you
want, and the agent picks the skill that fits.

| Skill | What it is for |
|---|---|
| `plan-change` | Plan a change before any code is written |
| `build-or-fix` | Build, fix or refactor, and prove that it works |
| `protect-existing-code` | Change old code without breaking what depends on it |
| `verify-change` | Run and test the project by its own `verify.md` |
| `find-recurring-bugs` | Find what had to be fixed again and which features brought bugs |
| `sketch-screen` | Decide a screen by looking at it first |
| `draw-flow` | See how code, data or a user flow fits together |

To plan first, ask for a plan and stop there. To go all the way, ask for the change.

## What it keeps in your repository

The skills stay short because the knowledge belongs to each project. The agent creates these files
when it learns something worth keeping, and corrects them as part of ordinary work.

| File | Holds |
|---|---|
| `.agent-os/verify/verify.md` | How to start and test the project |
| `.agent-os/traps.md` | What breaks without warning, and how to check it |

## Install

Use Node.js 18.18 or newer.

```bash
npx @sockulags/agent-os@latest install --platform both --yes
```

`both` means Claude Code and Codex. Use `claude`, `codex`, `antigravity` or `all` for another choice.
Add `--no-policy` to leave your global instructions alone. From a checkout, replace
`npx @sockulags/agent-os@latest` with `node cli/index.mjs`. Start a new session afterwards.

To share the skills with a team, run it with `--scope project` in the repository. Codex and
Antigravity read the same project folder, `.agents/skills`.

As a native plugin, use `--method plugin` with `claude` or `codex`.

## Update

```bash
npx @sockulags/agent-os@latest update --platform both --yes
```

This replaces earlier Agent OS skills and removes their hooks. Your own skills and hooks stay. The old
checks for protected paths and secrets end, so read [what changes](docs-site/guide/migration.md) first if you use Work or the old Core and Dev plugins.
