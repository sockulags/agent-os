---
description: Install Agent OS and make your first request.
---

# Getting started

Install once, start a new session and write what you want.

## Install

You need Node.js 18.18 or newer. The installer copies the skills into place, so Codex and Claude Code do not need to be installed to copy the skills.

<Install />

It also adds a short block to your global instructions about evidence, permissions and tone. Add `--no-policy` to skip it, or `--dry-run` to see every step first.

Check the result at any time.

```sh
npx @sockulags/agent-os@latest doctor
```

## Make a request

Start a new session in your project and write as you normally would.

> Fix the wrong total in the monthly report.

The agent chooses the skill. You do not need to prepare the repository or name a command.

::: tip When you want to choose
Name the skill yourself. Write `/build-or-fix` in Claude Code and Antigravity, or `$build-or-fix` in Codex. The Claude plugin spells it `/agent-os:build-or-fix`.
:::

## Decide how far it goes

What you ask for sets the limit.

| You write | The agent stops when |
|---|---|
| “Plan how to…” | You have a plan. No code has changed |
| “Fix…” or “Build…” | The change works and you can see the proof |
| “Which bugs…” | You have a report. No product code has changed |

Merging, deploying, deleting data and messaging people always need your word.

## Next

See [how a request moves through the skills](/guide/how-it-works), or read about [working in old code](/guide/old-code).
