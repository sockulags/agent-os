---
title: create-verify-skill
description: Record how to run and verify this project.
skill-description: Writes the way agents start and drive this project, and record a video of it. Start it once per project.
summary: Record how to run and verify this project
---

# create-verify-skill

**Bucket:** meta · **Invocation:** manual · `/create-verify-skill` (direct Claude), `/agent-os-work:create-verify-skill` (Claude plugin), or `$create-verify-skill` (Codex)

Run this once in the project before handing work to another agent. The agent tries the real startup and user paths, then writes tested instructions in `.agent-os/verify/verify.md`. Review the file for secrets and commit it with the project. Update it when setup or test data changes. Video capture uses the separate `agent-video` recorder.

## Example

```text
/create-verify-skill Record how to start the app and check an order as a buyer.
```

Run the commands and document the observable order state, setup and cleanup.

Run this command on its own. Inside a [Work run](/skills/work), the agent uses the same method directly.
