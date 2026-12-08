# Evidence and pull request

**You own the proof. The user judges the work from the report, not from the diff.**

Every playbook that changes code ends here. Where the journey saved a baseline, it was captured before the first edit.

1. Check the hook receipt for this stage. Run `tools/deslop.md` and save its receipt. Run `tools/no-comments.md`. Answer the test of each principle that the playbooks of this run and the tools and role files it opened name, under `principles` in `evidence.json`, per step 3 of `tools/evidence-report.md`. Answer from what the run did and name what shows it. Write `none` only when the principle did not apply. Then start a reviewer subagent per `tools/check.md` and give it the diff and the path of `evidence.json` with the receipts. Act on what it finds. Then list the claims. One claim per thing the user asked for, plus one per discovery you acted on. Write each so it can fail.
2. Run `tools/verify-claim.md` for each claim. Use the project's verify skill for what a user sees. If the project has none, say so and offer `tools/create-verify-skill.md`.
3. When the change touches the UI, record one video with `tools/record-video.md` that shows every UI change, as clips joined into one when there are several. Every new or changed element gets a `highlight` in the step that shows it. Give it subtitles and a calm pace, and no before side. Watch it yourself, open each screenshot, and read each transcript. A capture of the wrong screen is not evidence. When the change has no UI, write `"video": { "none": "<why>" }` in `evidence.json` and record nothing. Where the journey saved a baseline, name it beside the result in `evidence.json`.
4. Find what the change could break elsewhere. Name the one fact its safety rests on and run something that proves it. Add it as a claim.
5. Build the report with `tools/evidence-report.md`. The run has one evidence folder, `.agent-os/evidence/<short-name>/` in the main checkout, also when the code is in another worktree. Build one report per journey, and leave no stale folder beside the current one. Read `summary.md` once as the user will.
6. Stop here and put the report in the reply, as the claims table from `summary.md`. Do not push and do not open a pull request until the user says so.
7. On the user's yes, commit in small ordered commits, push, and open the pull request with `summary.md` as the body. Open it the way the project's policy says. Decide whether the video's GIF belongs in the body as proof: add it when it shows the change faster than the text does and the project's rules allow a capture there. Upload it as an attachment of the pull request, never by committing it. When the host gives no way to attach a file, leave it out and name its path in the evidence folder.
8. After the push, follow the pipeline with `playbooks/tend-pipeline.md` when the project has one.
9. After any change that follows review, rerun the affected checks and rebuild the report.
10. Merging is `playbooks/land.md`. It starts only when the user says to merge.

Hands over: nothing until the user says yes. Steps 8 and 10 name the playbooks that follow.

**Reply:** the claims table from `summary.md` first, then its path, both receipt results, and the views the video shows, or why there is none, the count of each verdict, the decisions you took alone, and what the user still has to check. Say plainly when a claim is `NOT VERIFIED`.
