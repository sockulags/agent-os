---
pageClass: flow-page
aside: false
title: Verification
---

# Verification

Choose the smallest check that can actually fail when the user’s goal is missed. For persistence, the decisive moment comes after restart.

<WorkFlow example="verify" />

## Match the claim to an observation

| Claim | Useful evidence |
|---|---|
| A label fits | Screenshot at the narrowest supported width with the longest translation. |
| Dragging works | Recorded interaction, final position and the value after reload. |
| A refund is safe to retry | A repeated request with the same key and one ledger entry. |
| An export respects permissions | Downloaded rows for two roles, including a record the restricted user must never see. |

Read `.agent-os/verify/verify.md` first. Run focused tests during implementation and repeat the real user path after integration. Changes to shared contracts call for broader tests. If the project has no tested startup recipe, use [create-verify-skill](/skills/create-verify-skill).

## Report limits

Record a before state where it matters. Show what you observed, which version you tested and which environment or data you lacked. For interactions where order matters, capture the sequence. Explain skipped recordings. Keep secrets and personal data out of screenshots and reports.

[Read the report and retention policy](/reference/work-records).
