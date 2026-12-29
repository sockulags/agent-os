---
description: Follow one request from words to a proven result.
---

# How it works

A request starts one skill, which brings in others when the work calls for them. Here is a bug fix from start to finish.

<Trace example="fix" />

## The agent finds the skill

Each skill is named after the task it does. Claude Code and Antigravity also read a short description of when to use it. Codex goes by the name alone, which is why the names are so plain.

A skill costs almost nothing until it is used. Only then does the agent read its instructions, and none of them is longer than a page.

## Plan first, or go straight through

`plan-change` and `build-or-fix` are the two main paths.

- **You want to decide first.** Ask for a plan. Read it, change it, then ask for the build.
- **You trust the direction.** Ask for the change. The agent plans as much as it needs and carries on.

It asks you a question only when the answer changes what you get. Everything else it decides, and tells you.

## Proof before done

Before it edits, the agent decides how success will be seen. A bug gets a test that fails before the fix and passes after it. At the end it tells you what it ran, what that showed and what is still unproven.

A riskier change also gets a second pair of eyes. When the work touches permissions, money, stored data, a shared contract or anything hard to undo, a fresh agent reviews it without seeing the first one’s reasoning. If the host cannot start one, you are told.

## What it cannot promise

Skills are instructions, and an agent can miss an instruction. Nothing runs in the background to catch it. Put rules that must always hold in [CI or a repository hook](/guide/team#rules-that-must-always-hold).
