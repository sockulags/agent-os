---
description: What changes when you update from Work, Core or Dev.
---

# Moving from Work, Core or Dev

One plugin replaces all three. An update swaps the skills and removes the old hooks.

::: danger Protection that ends
The old hooks could block edits to protected paths and commits with secrets, for example through `.agent-os/guards.json`. Nothing replaces them. If you rely on them, [set up a check your team shares](/guide/team#rules-that-must-always-hold) before you update.
:::

## Update

```sh
npx @sockulags/agent-os@latest update --platform both --yes
```

Leave out `--yes` to be asked before any hook is removed. With `--yes` you only see the warning. Your own skills, hooks and settings stay, including an old Agent OS hook that you have edited yourself.

A native plugin that the host updates on its own gives no warning.

## Find your old skill

| Before | Now |
|---|---|
| `/work`, `deliver-work` | `build-or-fix` |
| `plan-work`, `shape-work`, `capture-intent` | `plan-change` |
| `create-verify-skill`, `verify-before-done` | `verify-change` |
| `quality-ratchet`, `scope-guard`, `why` | `protect-existing-code` |
| `record-lesson` | Part of `build-or-fix` |
| `design-work` | `sketch-screen` |
| `explain-work`, `how`, `teach` | Ask directly, or use `draw-flow` for a picture |
| `check`, `check-work` | Part of `build-or-fix`. For someone else’s change, use the review built into your host |

## Clean up

- An existing `.agent-os/verify/verify.md` keeps working.
- Run logs are no longer written. You can delete `~/.agent-os/` and `.agent-os/evidence/` when you no longer need them.
- In Codex, remove an old `agent-os-work`, `agent-os-dev` or `agent-os-core` plugin in `/plugins`.

The earlier versions remain on npm if you want to go back.
