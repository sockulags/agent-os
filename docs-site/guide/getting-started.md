---
title: Getting started
description: Install Work in Claude Code or Codex and prepare a project for verification.
---

# Getting started

**Work is the default in 0.20.0.** Start a message with `/work` in Claude Code or `$work` in Codex.
Describe the outcome. Add why it matters and how you will recognize success if you know.
The agent reads the project, asks about unresolved decisions and chooses how to plan, deliver,
review and verify the result.

```text
/work Let support export filtered tickets. Opening the CSV in Excel should show only the rows on screen.
```

Ask for a plan and the agent stops at a plan. Ask for a change and it follows through to verification.
For a review of someone else's change, use `/check` or `$check`. The reviewer reports findings first.
Ordinary messages outside a run leave the Work hooks idle.

## Install

Use Node.js 18.18 or newer. Codex and Claude Code do not need to be installed to copy the skills.
From the root of a checkout of `main`, run the installer directly.

```bash
node cli/index.mjs install --platform both --yes
```

For npm, check the published version first. The following commands use Work once `latest` is
0.20.0 or newer. For a single host, replace `both` with `codex` or `claude`.

```bash
npm view @sockulags/agent-os version
npx @sockulags/agent-os@latest install --platform both --yes
npx @sockulags/agent-os@latest doctor
```

Start a new session. In Codex, open `/hooks` and trust the Agent OS hooks after installation
and after they change. Work registers `UserPromptSubmit`, `PreToolUse` and `Stop`. The first
opens a run when the command leads the prompt. The others guard edits and check the evidence
before the agent finishes. The host must actually run the hooks for these checks to apply.

## Prepare a project

Run `/create-verify-skill` in Claude Code or `$create-verify-skill` in Codex once for a project.
The agent exercises the real user flow and writes the tested steps to `.agent-os/verify/verify.md`.
Review and commit that file for the next person. If the project already has it, check that the
instructions still work. Video capture uses the separate [agent-video](https://github.com/sockulags/video) tool.

## Update or switch

A direct `update` keeps the installed choice. To switch from Classic to Work, use the same
host and scope as the existing install. With a checkout, replace `npx @sockulags/agent-os@latest`
in these commands with `node cli/index.mjs`.

```bash
npx @sockulags/agent-os@latest update --platform both --package work --dry-run
npx @sockulags/agent-os@latest update --platform both --package work --yes
```

The installer replaces managed skills, hooks and the managed global policy block. It preserves
unrelated entries and stops on a conflicting personal skill. Use `--no-policy` to leave global
instructions alone. Check project rules that still reference Classic skills. If the hosts use
different packages, update them separately or choose the target with `--package`.

- `--package work` installs the standalone Work plugin and its ten companion commands.
- `--package all` selects the Classic pair, Core and Dev, including quality and guard hooks.
- `--package core` selects Classic Core only, without hooks.

Use the same update command with the desired package to switch back. Finish any active run first.
If you used the local beta, [remove the trial installation](https://github.com/sockulags/agent-os/blob/main/plugins/agent-os-work/migration.md)
before switching. Keep your project verification file and run evidence.

## Native plugins

Choose one installation method per host. For native installations add `--method plugin` and install the
host CLI first. Native commands default to Work even on update, so pass `--package all` or
`--package core` explicitly to stay on Classic. Check the host plugin list and remove any remaining
alternative before starting a new session.

```bash
npx @sockulags/agent-os@latest install --platform claude --method plugin --package work
npx @sockulags/agent-os@latest install --platform codex --method plugin --package work
```

Use `/agent-os-work:work` with the Claude plugin and `$work` with Codex. The plugin is
`agent-os-work@agent-os-marketplace` in Claude Code and `agent-os-work@agent-os` in Codex.

## Next steps

See the [Work commands](/skills/), [where to start](/guide/where-to-start) and
[team setup](/guide/team-setup).
