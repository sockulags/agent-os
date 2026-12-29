---
description: Every command, option and folder of the Agent OS installer.
---

# Installer

`npx @sockulags/agent-os@latest` copies skills, updates them and checks them. It runs only when you call it.

## Commands

| Command | Does |
|---|---|
| `install` | Copies the skills and adds the global instructions |
| `update` | Replaces managed skills with the current ones and removes retired hooks |
| `doctor` | Reports versions, missing files and leftovers. Changes nothing |

## Options

| Option | Meaning |
|---|---|
| `--platform` | `claude`, `codex`, `antigravity`, `both` for Claude Code and Codex, or `all` |
| `--scope` | `user` for every project, or `project` for this repository. The plugin method also has `local` |
| `--method` | `direct` copies files. `plugin` uses the plugin command in Claude Code or Codex |
| `--no-policy` | Leaves your global instructions alone |
| `--dry-run` | Shows the steps without running them |
| `--yes` | Accepts the defaults without asking |
| `--offline` | Lets `doctor` skip the lookup on npm |

## Where files go

| Host | For you | For a project |
|---|---|---|
| Claude Code | `~/.claude/skills` | `.claude/skills` |
| Codex | `~/.codex/skills` | `.agents/skills` |
| Antigravity | `~/.gemini/config/skills` | `.agents/skills` |

Support for Antigravity follows its documentation. It has been tested with the installer, but not inside the app.

The installer replaces only skills it installed. If a skill of your own has the same name, it stops and changes nothing.

## Global instructions

Unless you pass `--no-policy`, a marked block is added to `~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md` or `~/.gemini/config/AGENTS.md`. It says what a request allows, that results need evidence and how to write to you. Text outside the markers is never touched. [Read the block](https://github.com/sockulags/agent-os/blob/main/policy.md).

## As a native plugin

```sh
npx @sockulags/agent-os@latest install --platform claude --method plugin
npx @sockulags/agent-os@latest install --platform codex --method plugin
```

This needs the host’s own command-line tool. Choose one method per host, or every skill appears twice.

## From a checkout

Replace `npx @sockulags/agent-os@latest` with `node cli/index.mjs` to try a version that is not released.
