---
title: why
description: Find recorded reasons for a design decision.
skill-description: Explains why code was built the way it is, from commits and discussions. Start it for a question about history when no run is open.
summary: Find recorded reasons for a design decision
---

# why

**Bucket:** workflow · **Invocation:** manual · `/why` (direct Claude), `/agent-os-work:why` (Claude plugin), or `$why` (Codex)

Name a behavior, file or distinctive piece of code. The agent traces the introducing change, later commits and available discussions. It separates documented reasons from inference and flags missing history.

## Example

```text
/why Why are retries limited to three?
```

Look up the change and cite the decision or state that no reason was recorded.

Run this command on its own. Inside a [Work run](/skills/work), the agent uses the same method directly.
