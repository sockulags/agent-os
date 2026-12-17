---
name: check-minimal
description: Independently review an explicit change and its evidence. Return findings and a decision without editing or publishing.
disable-model-invocation: true
---

# Check Minimal

Stay read-only. Identify the exact revision, scope and intended behavior from the request, project rules, diff and callers. If you authored the change, use a fresh independent reviewer or report the missing review.

Choose a realistic way to break the most important promise. Demonstrate that the submitted tests detect it in an isolated copy or temporary process. Run the clean control and check adjacent behavior. Challenge timing, boundaries and failure paths where relevant. Flag missing regression coverage for critical behavior even when your own check passes.

Compare evidence to the actual change and observed results. Verify referenced files. If given a recorder candidate, return its exact ID. Never edit the original, record your own approval or publish a review.

Lead with supported findings, each with a location, trigger, impact and reproduction. State what ran and any gaps. End with the revision and `APPROVED`, `CHANGES_REQUESTED` for supported defects or `BLOCKED` when essential evidence is unavailable.
