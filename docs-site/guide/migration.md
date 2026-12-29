# Moving from Work, Core or Dev

```sh
npx @sockulags/agent-os@latest update --platform both --yes
```

The update replaces the earlier skills and removes the hooks they installed. Your own skills, hooks and settings stay. Before it removes any hook it tells you which checks end, and asks you to continue unless you passed `--yes`. A native plugin that the host updates by itself gives no such warning.

| Before | Now |
|---|---|
| `/work`, `deliver-work` | `build-or-fix` |
| `plan-work`, `shape-work`, `capture-intent` | `plan-change` |
| `create-verify-skill`, `verify-before-done` | `verify-change` |
| `quality-ratchet`, `scope-guard`, `why` | `protect-existing-code` |
| `record-lesson` | Part of `build-or-fix` |
| `design-work` | `sketch-screen` |
| `explain-work`, `how`, `teach` | Ask directly, or use `draw-flow` for a picture |
| `check`, `check-work` | A step in `build-or-fix`. For someone else's change, use the review built into your host |

## What no longer happens

- Nothing stops an edit to a protected path or a commit that contains a secret. If you relied on `.agent-os/guards.json`, turn on push protection, a required check or a repository hook before updating.
- Nothing checks the evidence before the agent finishes. The skills ask for proof, but no hook enforces it.
- No run log is written. You can delete `~/.agent-os/` and `.agent-os/evidence/` when you no longer need them.

An existing `.agent-os/verify/verify.md` keeps working. In Codex, remove an old `agent-os-work`, `agent-os-dev` or `agent-os-core` plugin in `/plugins`. The earlier versions remain on npm.
