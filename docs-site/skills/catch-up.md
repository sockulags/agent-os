---
title: catch-up
description: Summarize what changed since your last message.
skill-description: Says what changed since your last message and which decisions wait for you. Start it when you return to a long run.
summary: Summarize what changed since your last message
---

# catch-up

**Bucket:** workflow · **Invocation:** manual · `/catch-up` (direct Claude), `/agent-os-work:catch-up` (Claude plugin), or `$catch-up` (Codex)

Use this after stepping away. The brief opens with what needs your input, then covers progress since your last message. It checks claims about branches, pull requests and builds against current evidence.

## Example

```text
/catch-up What happened while I was away?
```

Report recent progress and state whether any decision is waiting.

Run this command on its own. Inside a [Work run](/skills/work), the agent uses the same method directly.
