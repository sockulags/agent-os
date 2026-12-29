<p align="center">
  <a href="https://sockulags.github.io/agent-os/"><img src="docs-site/public/og.jpg" width="840" alt="Agent OS. Say what you want. The right skill follows."></a>
</p>

<p align="center">
  <a href="https://sockulags.github.io/agent-os/guide/getting-started">Get started</a> ·
  <a href="https://sockulags.github.io/agent-os/skills">Skills</a> ·
  <a href="https://sockulags.github.io/agent-os/guide/old-code">Old code</a> ·
  <a href="docs-site/changelog.md">Changelog</a>
</p>

# Agent OS

Seven short skills for Claude Code, Codex and Antigravity. They plan a change, build it with proof and
take care of old code. Write what you want, and the agent picks the skill that fits. There are no hooks,
no logs and nothing running in the background.

## Install

You need Node.js 18.18 or newer.

```bash
npx @sockulags/agent-os@latest install --platform all --yes
```

Choose `claude`, `codex` or `antigravity` for a single host, or `both` for Claude Code and Codex. The
command also adds a short block to your global instructions. Add `--no-policy` to skip it.

Start a new session and write what you want.

> Fix the wrong total in the monthly report.

## Skills

| Skill | What it is for |
|---|---|
| `plan-change` | Plan a change before any code is written |
| `build-or-fix` | Build, fix or refactor, and prove that it works |
| `protect-existing-code` | Change old code without breaking what depends on it |
| `verify-change` | Run and test the project by its own `verify.md` |
| `find-recurring-bugs` | Find what had to be fixed again and which features brought bugs |
| `sketch-screen` | Decide a screen by looking at it first |
| `draw-flow` | See how code, data or a user flow fits together |

Ask for a plan and the agent stops at the plan. Ask for the change and it goes all the way.

## Your repository remembers

The skills stay short because the knowledge belongs to each project. The agent keeps two small files
current as part of ordinary work. Most changes add nothing to them.

| File | Holds |
|---|---|
| `.agent-os/verify/verify.md` | How to start and test the project |
| `.agent-os/traps.md` | What breaks without warning, and how to check it |

## Share it with your team

Run this in the repository and commit the result.

```bash
npx @sockulags/agent-os@latest install --platform all --scope project --no-policy --yes
```

## Update

```bash
npx @sockulags/agent-os@latest update --platform all --yes
```

> [!WARNING]
> Coming from Work, Core or Dev? The update removes their hooks, and with them the checks for protected
> paths and secrets. Read [what changes](https://sockulags.github.io/agent-os/guide/migration) first.
> Your own skills and hooks stay.

Every option is in the [installer reference](https://sockulags.github.io/agent-os/reference/installer).
To change a skill, start with [writing skills](https://sockulags.github.io/agent-os/reference/writing-skills).
