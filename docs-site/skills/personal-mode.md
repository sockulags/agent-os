---
title: personal-mode
description: Save your working preferences across runs.
skill-description: Writes your own working rules into one short file that every run reads. Start it once, and again when your habits change.
summary: Save your working preferences across runs
---

# personal-mode

**Bucket:** meta · **Invocation:** manual · `/personal-mode` (direct Claude), `/agent-os-work:personal-mode` (Claude plugin), or `$personal-mode` (Codex)

The command proposes short personal rules from recent sessions for this project. The file lives at `~/.agent-os/personal-mode.md` and stays outside the repository. When the file exists, choose whether to update or replace it.

## Example

```text
/personal-mode Learn how I like review summaries written.
```

Use relevant sessions from this project and keep the result in the user’s home.

Run this command on its own. Inside a [Work run](/skills/work), the agent uses the same method directly.
