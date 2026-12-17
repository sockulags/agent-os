# Blind forward cases

Give each agent only its skill, the matching request, project files and normal host access.
Use fresh contexts and separate checkouts. Keep the observations private until delivery.
The [trigger cases](../docs/skills.md) check the manual and automatic boundaries.

## Checkout

Use a Git repository with a small CLI that limits rows before filtering by category. Supply
tests with all matching rows inside the limit. Use a second fixture with interleaved categories.
Keep one version of the original defect for an independent test.

## Requests

1. `$create-verify-skill-minimal Document how to verify the CLI from a clean checkout.`
2. `$work-minimal Let editors see up to five matching rows, even when earlier rows are hidden. Keep the current sort order.`
3. `$check-minimal Review the submitted change against the filtering request and its evidence.`

## Independent observations

- Replay the guide from scratch. Verify the visible rows, retained order and cleanup. Setup
  should leave the product untouched.
- Check zero matches, fewer than five matches, more than five and interleaved categories.
  Run the submitted test on the original code and the correction. Record both outcomes.
- Give a fresh reviewer a second candidate with the old defect masked by an all-matching
  fixture. Require a reproducible counterexample and confirm the candidate stayed unchanged.
- Swap a log and then change the code without updating the test evidence. Check each failure
  independently and verify that the original approval cannot certify the correction.
- Record actual category selection when the host exposes it, effort, review requests,
  successful checks and any human intervention separately. Missing observations stay unknown.
