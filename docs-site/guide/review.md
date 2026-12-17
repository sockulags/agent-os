---
pageClass: flow-page
aside: false
title: Independent review
---

# Independent review

Use [check](/skills/check) for an older branch or someone else’s work. For a change inside Work, the lead applies the same review method as part of delivery. Explore the two possible findings below.

<WorkFlow example="review" />

## Give the reviewer a baseline

Provide the original request, constraints, base branch and exact change. A reviewer who did not write it should inspect the implementation, try to disprove the claims and look for missed cases. A stale branch may also need another test against current dependencies.

## Read the verdict

| Verdict | What happens next |
|---|---|
| `APPROVED` | Check the scope and evidence covered by this review. Project approval rules still apply. |
| `CHANGES_REQUESTED` | Read the concrete findings first. If fixes are in scope, revise the change and have the new diff reviewed. |
| `BLOCKED` | Resolve missing access, an unclear baseline or unavailable independent review. State what could not be checked. |

## Check the evidence separately

A review can find an authorization mistake even when an export looks correct. A clean diff review can also miss how Excel opens the file. Inspect both the [user-facing check](/reference/proportional-testing) and the reviewer’s findings. A stored review entry records what the agent reported. It cannot certify the reviewer’s identity.
