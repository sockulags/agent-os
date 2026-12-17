# Evidence and pull request

**You own the proof. The user judges the work from the report, not from the diff.**

Every playbook that changes code ends here. Where the journey saved a baseline, it was captured before the first edit.

1. Check the stage receipt. Run `tools/deslop.md` and `tools/no-comments.md` on the final diff. Save the cleanup check. Write one falsifiable claim per requested outcome.
2. Apply `tools/verify-claim.md` to each claim. Use the project verification instructions where available.
3. For appearance, inspect screenshots at the affected sizes and states. For a sequence whose order or timing matters, record the interaction with `tools/record-video.md`. Test the resulting state separately. Never infer persistence from an image.
4. Test the most likely regression. Review the final diff under the entry rules. Use `tools/check.md` when independent review is required. Fix confirmed defects and repeat affected checks and review.
5. Build one report with `tools/evidence-report.md`. Record how the review was done, the risk checked and the finding. Report any missing required review as a blocker.
6. Return the verdicts and decisive observations. Stop here unless the user authorized publication. Do not publish a failed or incomplete change as ready.
7. On the user's yes, run `node <plugin>/scripts/cleanup.mjs delivery <run> pending` before pushing. This protects the evidence even if the session stops before it records the pull request number. If the run predates `retention.json`, skip delivery commands. Older evidence stays protected.
8. Commit in small ordered commits, push, and open the pull request with `summary.md` as the body. Record its number with `node <plugin>/scripts/cleanup.mjs delivery <run> open <number>`. Open it the way the project's policy says. Decide whether the video's GIF belongs in the body as proof: add it when it shows the change faster than the text does and the project's rules allow a capture there. Upload it as an attachment of the pull request, never by committing it. When the host gives no way to attach a file, leave it out and name its path in the evidence folder.
9. After the push, follow the pipeline with `playbooks/tend-pipeline.md` when the project has one.
10. After any change that follows review, rerun the affected checks and rebuild the report.
11. Merging is `playbooks/land.md`. It starts only when the user says to merge.

Hands over: nothing until the user says yes. Steps 9 and 11 name the playbooks that follow.

**Reply:** the outcome, evidence for each claim, review result and unresolved risks. Link `summary.md`. State whether publication was requested and completed when relevant.
