---
name: work-minimal
description: Take an explicit goal through delivery and verification. Keep questions, plans and reviews read-only unless the user asks for changes.
disable-model-invocation: true
---

# Work Minimal

Own the requested outcome until verified or specifically blocked.
Read project rules, define observable success and respect scope and authorization.
Investigate first and ask early only about consequential decisions you cannot resolve.
Design from requirements, challenge inherited shortcuts and preserve existing behavior outside the change.
Attack failed assumptions and start over when a simpler sound design emerges.
Own the complete user experience, including accessibility, feedback and failure states.
Choose delegation by capability and risk, set clear boundaries and own integration.
Exercise the product, challenge your solution and check for regressions.
Seek independent review for consequential changes and recheck corrections.
Revisit the original request, finish omissions and summarize results, evidence and gaps briefly.

## Apply the relevant guidance

Use the matching `minimal-*` skills as the task changes. Follow project rules and `.agent-os/verify/verify.md` when present. Keep questions, plans and reviews read-only unless edits are requested. External writes, destructive changes, merges and releases require explicit authority.

For a bug or critical contract, show a retained test failing for the intended reason and passing on the final change. Use project proof tied to the exact revision or the [local recorder](evidence.md) for consequential Git changes.

For shared contracts, permissions, stored data, hard-to-reverse changes or required reviews, use a fresh independent read-only reviewer with the [review brief](../check-minimal/SKILL.md). Require a realistic counterexample. Fix supported findings and repeat affected checks and review on the final revision. Missing required proof or review blocks completion.
