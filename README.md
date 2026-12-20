# Agent OS

[Documentation](https://sockulags.github.io/agent-os/) · [Work runtime and evidence](plugins/agent-os-work/README.md) · [Migration](plugins/agent-os-work/migration.md)

**Agent OS 0.21.0 ships Work only.** Start a message with `/work` in Claude Code or `$work` in Codex.
Describe the outcome. Add why it matters and how you will recognize success if you know.
The agent reads the project, asks about unresolved decisions and chooses how to plan, deliver,
review and verify the result.

```text
/work Let support export filtered tickets. Opening the CSV in Excel should show only the rows on screen.
```

Ask for a plan and the agent stops at a plan. Ask for a change and it follows through to verification.
For a review of someone else's change, use `/check` or `$check`. The reviewer reports findings first.
Ordinary messages outside a run leave the Work hooks idle.

## Local development

[Work Minimal](plugins/agent-os-work-minimal/README.md) is the checkout-only alternative under
development. Try it alongside Work with separate manual commands. The installer, npm package,
marketplaces and default workflow continue to use Work.

[Teamwork](plugins/teamwork/README.md) is a separate checkout-only plugin for private notes,
shared team guidance and offline project handoffs. Open `plugins/teamwork/` as your workspace
and say `Starta` or `Start`. No installation is required.

## Install

Use Node.js 18.18 or newer. Codex and Claude Code do not need to be installed to copy the skills.
From the root of a checkout of `main`, run the installer directly.

```bash
node cli/index.mjs install --platform both --yes
```

For npm, run the commands below. For a single host, replace `both` with `codex` or `claude`.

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

A normal `update` preserves an existing Classic installation and requires explicit migration. To switch from Classic to Work, use the same
host and scope as the existing install. With a checkout, replace `npx @sockulags/agent-os@latest`
in these commands with `node cli/index.mjs`.

```bash
npx @sockulags/agent-os@latest update --platform both --package work --dry-run
npx @sockulags/agent-os@latest update --platform both --package work --yes
```

The installer replaces managed skills, hooks and the managed global policy block. It preserves
unrelated entries and stops on a conflicting personal skill. Use `--no-policy` to leave global
instructions alone. Check project rules that still reference Classic skills.
Finish active runs before migrating. For the old workflow, use
[0.19.1](https://github.com/sockulags/agent-os/tree/v0.19.1) in a clean installation.
Review [project guards](https://sockulags.github.io/agent-os/reference/guards) for supported path and staged secret checks.
Keep required always-on checks in CI or repository hooks.

## Native plugins

Choose one method per host. Native plugins require the host CLI. For a native migration use
`update --method plugin --package work` with the original host and scope. Check the host plugin
list for remaining Classic entries and remove them before starting a new session.

```bash
npx @sockulags/agent-os@latest install --platform claude --method plugin --package work
npx @sockulags/agent-os@latest install --platform codex --method plugin --package work
```

Use `/agent-os-work:work` with the Claude plugin and `$work` with Codex. The plugin is
`agent-os-work@agent-os-marketplace` in Claude Code and `agent-os-work@agent-os` in Codex.

## Work skills

| Skill | Bucket | Invocation | Purpose |
|---|---|---|---|
| `work` | workflow | manual | Take a goal through the steps it needs and show the result |
| `check` | workflow | manual | Get independent findings on a specific change |
| `create-verify-skill` | meta | manual | Record how to run and verify this project |
| `how` | workflow | manual | Trace how part of the code works today |
| `why` | workflow | manual | Find recorded reasons for a design decision |
| `teach` | workflow | manual | Learn one concept through a project example |
| `recall` | workflow | manual | Reconstruct recent decisions and open work on a topic |
| `catch-up` | workflow | manual | Summarize what changed since your last message |
| `personal-mode` | meta | manual | Save your working preferences across runs |
| `sharpen` | workflow | manual | Make a request more precise before starting |
| `reframe` | workflow | manual | Find domain terms for the problem you are describing |
