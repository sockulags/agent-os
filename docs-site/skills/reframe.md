---
title: reframe
description: Find domain terms for the problem you are describing.
skill-description: Gives the expert words for what you are building and rewrites your description with them. Start it when the terms feel wrong.
summary: Find domain terms for the problem you are describing
---

# reframe

**Bucket:** workflow · **Invocation:** manual · `/reframe` (direct Claude), `/agent-os-work:reframe` (Claude plugin), or `$reframe` (Codex)

Bring a rough description and examples. The agent checks the vocabulary against the supplied material, explains competing interpretations and rewrites your description using precise terms. You can use the result to search for prior work or brief a colleague.

## Example

```text
/reframe What is the right term for undoing one operation across services?
```

Distinguish possible meanings and connect the most likely one to the example.

Run this command on its own. Inside a [Work run](/skills/work), the agent uses the same method directly.
