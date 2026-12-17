---
title: how
description: Trace how part of the code works today.
skill-description: Explains how one part of the code works, with cited lines. Start it for a question about the code when no run is open.
summary: Trace how part of the code works today
---

# how

**Bucket:** workflow · **Invocation:** manual · `/how` (direct Claude), `/agent-os-work:how` (Claude plugin), or `$how` (Codex)

Name the behavior you want to understand. The answer follows the runtime path, points to the relevant files and lines, and explains how the data changes. For the history behind a decision, use [why](/skills/why).

## Example

```text
/how How does the receipt get from checkout to email?
```

Follow the entry point, queue and sender with source locations.

Run this command on its own. Inside a [Work run](/skills/work), the agent uses the same method directly.
