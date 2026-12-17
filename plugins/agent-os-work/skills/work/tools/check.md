# Check

Produces a review of one change by a reviewer who did not write it. Report findings first. Change nothing unless the user asked for fixes.

1. Identify the base commit, the candidate and the changed files, including uncommitted changes. Read the original request, linked issue or plan, explicit exclusions, acceptance examples and any `REVIEW.md`. Use the project's priorities. If the target or a deciding requirement is missing, look for it before asking the user.
2. Freeze the diff. For a code delivery, include the candidate ID in the brief as described in `tools/evidence-report.md`. Start one read-only reviewer in a fresh context. Put `worker.md` and `workers/reviewer.md` first in the brief. Give the requirement, boundaries, previous behavior, exact change, deciding check and available evidence. Leave out the author's reasoning. Include any comment check from `tools/no-comments.md` in the same brief.
3. Match the returned answer to the reviewer and candidate. Keep the original status and scope. A missing reviewer, missing answer or different candidate means `BLOCKED`. Never present your own reading as independent.
4. Check each finding against the request, code, tests and project rules. For a required fix give priority, location, trigger, evidence, consequence and the smallest correction. Separate optional follow-ups. Explain rejected findings that affected the decision. A preference cannot restart review. A broken requirement cannot be dismissed as outside scope.
5. When authorized to fix, correct supported problems in scope and rerun affected checks. Give a fresh reviewer the accepted findings, changes since review and plausible regressions. Widen review only when more behavior changed. Keep any newly proven material defect. Resolve disagreements from evidence. Ask the user only for a material choice you cannot settle.
6. Apply the status rules in `workers/reviewer.md` to your own decision. If it differs, preserve the reviewer's answer and give your reason. Resolve missing evidence before declaring approval.

Use `interrogate.md` for a requested attempt to break the change. `APPROVED` never replaces human approval required by the project.

Returns: required corrections and optional follow-ups, or "No findings", then the candidate, reviewer, scope, any fixes, material gaps and exactly one final status.
