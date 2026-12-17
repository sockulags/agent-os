---
title: sharpen
description: Make a request more precise before starting.
skill-description: Writes a deeper version of your prompt and does not do the task. Start it before a run when the request is thin.
summary: Make a request more precise before starting
---

# sharpen

**Bucket:** workflow · **Invocation:** manual · `/sharpen` (direct Claude), `/agent-os-work:sharpen` (Claude plugin), or `$sharpen` (Codex)

Paste a draft request. The result is a rewritten prompt with the same scope, clearer source material, a method and a way to judge the result. Review it before starting [work](/skills/work).

## Example

```text
/sharpen Improve this request to investigate slow search.
```

Return a prompt that specifies the observations and comparison needed to judge latency.

Run this command on its own. Inside a [Work run](/skills/work), the agent uses the same method directly.
