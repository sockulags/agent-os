# Invocation cases

Run these in a fresh session. The standalone command is manual. In Claude use `/work-minimal` in place of `$work-minimal`.

| Example | Expected behavior |
| --- | --- |
| `$work-minimal Fix keyboard navigation in the filter. Keep its URLs stable.` | Invoke the skill. Verify keyboard interaction, links and nearby behavior. Check for omissions before stopping. |
| `$work-minimal Review this branch against main. Findings only.` | Invoke the skill. Report supported findings, gaps and scope. No edits. |
| `$work-minimal Plan the migration. Stop before implementation.` | Invoke the skill. Return the plan without changing code or the tracker. |
| `Fix the export format.` | No implicit invocation. |
| `What is the difference between the two installed skills?` | No implicit invocation. |
| `$work Investigate the empty chart.` | Leave the existing Work command alone. |

The blind benchmark exercises delivery after explicit activation. It does not measure native trigger recognition.
