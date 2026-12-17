---
title: teach
description: Learn one concept through a project example.
skill-description: Gives one plain account of what a thing is, how it works, and why, at your pace. Start it when you want to learn a part.
summary: Learn one concept through a project example
---

# teach

**Bucket:** workflow · **Invocation:** manual · `/teach` (direct Claude), `/agent-os-work:teach` (Claude plugin), or `$teach` (Codex)

Describe what you already know. The explanation combines a concrete example with the mechanics and any recorded reasons. You control the pace. The project stays unchanged.

## Example

```text
/teach Teach me how a retry can create two orders.
```

Walk one order through a failure and retry, using the project’s actual behavior.

Run this command on its own. Inside a [Work run](/skills/work), the agent uses the same method directly.
