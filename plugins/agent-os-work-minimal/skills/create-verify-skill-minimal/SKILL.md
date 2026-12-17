---
name: create-verify-skill-minimal
description: Create or repair a project's verification guide on explicit request. Exercise real behavior and document the proof without changing the product.
disable-model-invocation: true
---

# Create a verification guide

Read project rules and existing verification instructions. Preserve working guidance and project-specific evidence requirements. Limit edits to `.agent-os/verify/verify.md` unless more was requested.

From a safe clean start, run the real commands. Confirm the build and instance, drive a user action through the supported interface and inspect its effect. Use test data. Save the required proof, excluding credentials and personal data. Stop only processes you started.

Write the shortest repeatable guide covering setup, launch, instance check, action, expected state, relevant regression checks, proof location and cleanup. Include video steps only when useful or required. Keep product fixes separate.

Replay the written guide from scratch. Inspect the saved proof after cleanup. Report the path, observed outcome and any unproven steps with reasons. Mark an incomplete guide as a draft.
