# Verify claim

Produces one verdict for one claim, with the artifacts that show it.

A recap is not verification. Verification can come out against you.

1. Write the claim so it can fail. Name the condition, what you will observe, and the result that counts as a pass. "The form is better" cannot fail. "An invalid number shows an error when the field loses focus" can.
2. Choose the observation that could refute this claim. Use the project's verify skill or `drive-ui.md` and `drive-cli.md`.
   - For logic, run an assertion on a representative input and a boundary case. Save the command, output and exit status.
   - For persistence, write a distinct value, restart the process and read it back through the normal interface.
   - For layout, capture the affected viewport, theme and state. Inspect the image for the claimed alignment or clipping. For exact parity, compare pixels with the saved reference.
   - For a sequence, record the actions and state transitions. Assert the resulting state independently of the recording.
   - For performance, repeat the same workload before and after. Report units, sample count and spread per `benchmark-checklist.md`. Treat an effect within measurement noise as inconclusive.
3. For a regression, comparison or preservation claim use the original capture. If missing, reproduce the original state in an isolated checkout. For genuinely new behavior give the reason no baseline exists.
4. Capture the treatment from the changed code with the same command, the same data, and the same environment as the baseline.
5. Save both under the evidence folder: `baseline/<claim>.*` and `treatment/<claim>.*`. A screenshot shows a screen. A text file holds a command, its output, and its exit code.
6. Compare the two artifacts yourself. Open the screenshot. Read the output.
7. Give exactly one verdict.
   - `VERIFIED` when the observed result meets the stated condition. For preservation the result must match the baseline.
   - `NOT VERIFIED` when the observation contradicts the condition.
   - `INCONCLUSIVE` when a required comparison is missing, the check could not run or the observation cannot distinguish the alternatives. Identify the missing evidence.

Do not soften a negative result. A clear `NOT VERIFIED` saves the user a round through the test environment.

Returns: the claim, the verdict, the check that was run, and the paths of the baseline and treatment artifacts.
