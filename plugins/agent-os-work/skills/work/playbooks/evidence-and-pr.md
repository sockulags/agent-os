# Evidence and pull request

**You own the proof. The user judges the work from the report, not from the diff.**

Every playbook that changes code ends here. Where the journey saved a baseline, it was captured before the first edit.

1. Check the stage receipt. Run `tools/deslop.md` and prepare the comment check in `tools/no-comments.md` before review. Save the cleanup check. Write one falsifiable claim per requested outcome.
2. Apply `tools/verify-claim.md` to each claim. Use the project verification instructions where available.
3. For appearance, inspect screenshots at the affected sizes and states. For a sequence whose order or timing matters, record the interaction with `tools/record-video.md`. Test the resulting state separately. Never infer persistence from an image.
4. Test the most likely regression. When authorized to publish, make small ordered local commits before review. Capture the candidate per `tools/evidence-report.md` before review. Use `tools/check.md` when independent review is required. Include the comment check. Reuse a completed review of the same candidate and scope. After fixes rerun affected checks. Update any local commits and get a targeted review of the new candidate.
5. Build one report with `tools/evidence-report.md`. Keep the original review and your decision separate. A missing required review blocks delivery.
6. Return the verdicts and decisive observations. Stop here unless the user authorized publication. Do not publish a failed or incomplete change as ready.
7. On the user's yes, run `node <plugin>/scripts/cleanup.mjs delivery <run> pending` before pushing. This protects the evidence even if the session stops before it records the pull request number. If the run predates `retention.json`, skip delivery commands. Older evidence stays protected.
8. Check the report is current and delivery is ready before pushing. Push and open the pull request with `summary.md` as the body. Record its number with `node <plugin>/scripts/cleanup.mjs delivery <run> open <number>`. Open it the way the project's policy says. Decide whether the video's GIF belongs in the body as proof: add it when it shows the change faster than the text does and the project's rules allow a capture there. Upload it as an attachment of the pull request, never by committing it. When the host gives no way to attach a file, leave it out and name its path in the evidence folder.
9. After the push, follow the pipeline with `playbooks/tend-pipeline.md` when the project has one.
10. If the candidate changes, repeat steps 4 and 5 before delivery.
11. Merging is `playbooks/land.md`. It starts only when the user says to merge.

Hands over: nothing until the user says yes. Steps 9 and 11 name the playbooks that follow.

**Reply:** the outcome, evidence for each claim, review result and unresolved risks. Link `summary.md`. State whether publication was requested and completed when relevant.
