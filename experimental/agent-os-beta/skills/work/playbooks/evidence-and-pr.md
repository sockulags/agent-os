# Evidence and pull request

**You own the proof. The user judges the work from the report, not from the diff.**

Every playbook that changes code ends here. The baseline was captured at the start of the run, before the first edit.

1. List the claims. One claim per thing the user asked for, plus one per discovery you acted on. Write each so it can fail.
2. Run `tools/verify-claim.md` for each claim. Use the project's verify skill for what a user sees. If the project has none, say so and offer `tools/create-verify-skill.md`.
3. Open each screenshot and read each transcript yourself. A capture of the wrong screen is not evidence.
4. Find what the change could break elsewhere. Name the one fact its safety rests on and run something that proves it. Add it as a claim.
5. Build the report with `tools/evidence-report.md`. Look at it once in a browser.
6. Stop here and hand the report to the user. Do not push and do not open a pull request until the user says so.
7. On the user's yes, commit in small ordered commits, push, and open the pull request with `summary.md` as the body. Open it the way the project's policy says.
8. After the push, follow the pipeline with `playbooks/tend-pipeline.md` when the project has one.
9. After any change that follows review, rerun the affected checks and rebuild the report.
10. Merging is `playbooks/land.md`. It starts only when the user says to merge.

**Reply:** the path of `report.html` first. Then the count of each verdict, the decisions you took alone, and what the user still has to check. Say plainly when a claim is `NOT VERIFIED`.
