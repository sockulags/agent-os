---
title: check
description: Get independent findings on a specific change.
skill-description: Reviews one change through a reviewer who did not write it, findings first. Start it for a diff, a commit, a branch, or a pull request.
summary: Get independent findings on a specific change
---

# check

**Bucket:** workflow · **Invocation:** manual · `/check` (direct Claude), `/agent-os-work:check` (Claude plugin), or `$check` (Codex)

Use this for a colleague’s branch, an old pull request or a local diff. Give the goal and base if known. The reviewer checks the actual changes against the goal and available evidence. Expect reproducible findings first and a status at the end. Ask explicitly if you want fixes.

The reviewer sees the original request, current diff and deciding check. A missing reviewer,
missing answer or review of a different version blocks approval. The result names the candidate,
the reviewer and any gaps, then ends with `APPROVED`, `CHANGES_REQUESTED` or `BLOCKED`.
When you request fixes, changes need a new review. Project approval rules still apply.

## Example

```text
/check Review the checkout changes against main for duplicate orders.
```

Identify the base and diff, seek an independent review and lead with reproducible findings.

Run this command on its own. Inside a [Work run](/skills/work), the agent uses the same method directly.
