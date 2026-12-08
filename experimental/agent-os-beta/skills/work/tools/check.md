# Check

Produces a review of one change by a reviewer who did not write it, with findings first and one status at the end.

Report the findings. Fix nothing unless the user asked for fixes.

1. Fix what is reviewed: a diff, a commit, a branch, or a pull request, at one named commit. State the goal, the boundaries, and the check for done, from the request and the project's policy. Read `REVIEW.md` at the repository root when it exists.
2. Start one read-only subagent with a fresh context. Give it the goal, the boundaries, the check, the commit, and the evidence that exists. Give it the path of the run's `evidence.json` when there is one, so it judges the answers to the principles' tests. The first line of its brief names `worker.md` and `workers/reviewer.md`. That second file holds the questions it must answer. Tell it to read the diff and the code around it, to run the check, and to report only what the code, the tests, or a run supports. You did the work, so you are not the reviewer.
3. When no subagent can start or it returns nothing, the status is `BLOCKED`. Never present your own reading as an independent review.
4. Read each finding against the code yourself. Keep a finding the code supports. Drop style, taste, and risks that need a later change to matter.
5. Write each kept finding with a priority, the file and line, the evidence, the effect on a user or a caller, and the change it requires.
6. When the user asked for fixes, fix only the kept findings inside the change. Rerun the check. Start a fresh subagent to review what you changed.
7. End with exactly one status: `APPROVED`, `CHANGES_REQUESTED`, or `BLOCKED`.

`interrogate.md` is the tool when the question is whether the change can be broken by running it. This tool reads the change against its goal. `APPROVED` here never replaces an approval the project requires from a person.

Returns: the findings, or the line "No findings", then the commit that was reviewed, what was fixed when fixes were asked for, and the status.
