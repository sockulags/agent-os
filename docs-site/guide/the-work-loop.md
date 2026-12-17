---
pageClass: flow-page
aside: false
title: The work loop
---

# The work loop

Describe the result you need. Work reads the project, chooses a path and decides which checks would demonstrate that result. Select a step to follow a bug through the loop.

<WorkFlow example="bug" />

## How much to specify

A useful request names the problem, who is affected and a visible sign of success. Include boundaries such as “keep the API compatible” or “plan only”. Leave implementation choices open when you have no preference.

A question can end with an answer. Planning stops at a proposal. A change can involve a baseline, one edit or [several units](/guide/delegation), [verification](/reference/proportional-testing), [review](/guide/review) and a report. A request to review ends at findings unless you also ask for fixes.

## When Work needs you

The agent looks for answers in the project first. It can choose a reversible detail and tell you what it chose. It should ask early when a decision changes what you get. For instance, whether exported tickets can include private notes is a product and privacy decision.

A request to implement covers the scoped change. Give explicit authority for publishing, merging, deployment or other external writes. Your repository may have additional approval rules.

## Correct a run

Send a separate message during the run. The prompt hook recognizes forms such as the following.

```text
New check: Three filtered rows open in Excel. Reason: Support uses Excel.
```

The previous decision stays in the history. The agent must recheck the affected work. To deliberately stop without verification, send `Close without verification` on its own. The result is recorded as `NOT VERIFIED`.

## Read the result

Look for an observation that matches your request. A passing test suite alone cannot show what the exported file contained. Open the [evidence report](/reference/work-records) for details and unresolved gaps.
