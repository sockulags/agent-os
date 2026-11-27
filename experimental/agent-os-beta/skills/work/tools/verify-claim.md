# Verify claim

Produces one verdict for one claim, with the artifacts that show it.

A recap is not verification. Verification can come out against you.

1. Write the claim so it can fail. Name the condition, what you will observe, and the result that counts as a pass. "The form is better" cannot fail. "An invalid number shows an error when the field loses focus" can.
2. Pick the smallest check that could prove the claim wrong. Use the project's verify skill when the claim is about what a user sees. Use `drive-ui.md` or `drive-cli.md` when the project has none.
3. Capture the baseline from the code before the change. The entry captured it at the start of the run when the behavior existed. If it did not, check out the base commit in a separate worktree and capture it there. When the behavior is new, record `none` with the reason.
4. Capture the treatment from the changed code with the same command, the same data, and the same environment as the baseline.
5. Save both under the evidence folder: `baseline/<claim>.*` and `treatment/<claim>.*`. A screenshot shows a screen. A text file holds a command, its output, and its exit code.
6. Compare the two artifacts yourself. Open the screenshot. Read the output.
7. Give exactly one verdict.
   - `VERIFIED`: baseline and treatment differ the way the claim predicts, and nothing else explains the difference.
   - `NOT VERIFIED`: the behavior is unchanged or moved the wrong way.
   - `INCONCLUSIVE`: no valid baseline, a failed capture, or a difference in environment. Say what a valid check would need.

Do not soften a negative result. A clear `NOT VERIFIED` saves the user a round through the test environment.

Returns: the claim, the verdict, the check that was run, and the paths of the baseline and treatment artifacts.
