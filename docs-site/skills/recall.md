---
title: recall
description: Reconstruct recent decisions and open work on a topic.
skill-description: Rebuilds where your recent work on a topic stands, from your own sessions and the shared record. Start it before you pick a topic up.
summary: Reconstruct recent decisions and open work on a topic
---

# recall

**Bucket:** workflow · **Invocation:** manual · `/recall` (direct Claude), `/agent-os-work:recall` (Claude plugin), or `$recall` (Codex)

Give a topic and optionally a time window. The default is the last seven days in this project. The agent compares available sessions with commits, issues and pull requests and checks what is still open. To hear only what happened during this conversation, use [catch-up](/skills/catch-up).

## Example

```text
/recall Where did we leave the invoice export?
```

Limit the search to this project and verify current branch and merge state.

Run this command on its own. Inside a [Work run](/skills/work), the agent uses the same method directly.
