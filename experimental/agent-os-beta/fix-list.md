# Fix list after the e-forms epic run

Superseded in part on 2026-12-01. Evidence is one video per pull request with no before side, and a baseline is saved only where it is the proof. Fault 6 and the before and after in the design change below then apply only to `bug-fix`, `perf-issue`, `hillclimb`, `refactoring`, and `visual-parity`. `proposal-journeys.md` and `rebuild-plan.md` win where they differ from this file.

Written 2026-11-30, while the run was still on unit 2 of 4. Nothing here is fixed yet. Do not change `scripts/` or `skills/` while that run is live, because the session loads the hook from this folder on every call.

## What the run was

The thirteenth run, and the first on real product code. One Claude Code session in `C:\NextJs\e-forms` planned epic #2430 (disable a customer, schedule its deletion, purge its data) with `playbooks/initiative.md`, then delivered the units one at a time on a project branch with `playbooks/feature.md`. Unit 1 merged into the project branch through PR #2442 after two review rounds. The findings come from the run log at `.agent-os/evidence/kund-2430/run-log.md` in e-forms, the session transcript, PR #2442, and two of the screenshots. The product code was not read.

## What worked and must survive the fixes

- The independent reviewer found real faults, among them a token file download with no check for a disabled customer.
- The coordinator opened the screenshots and found three faults in them.
- The run log carried a lesson from unit 1 to unit 2.
- Known gaps were written down for the pull request.

## Faults in the hook

1. **Blind in worktrees.** `insidePlans` in `scripts/gate.mjs` treats every file outside the project folder as exempt, and `treeStamp` reads only the folder the session started in. The whole run worked in other worktrees, so the stop rule never asked for a report. Fix: record each worktree of the same repository that the run edits or creates, and count a change in any of them.
2. **The task list refusal can be waited out.** The hook refused `begin` once, the agent sent the same command again, and it passed. The session has no task list call at all. Fix: keep refusing until a task list call is seen. Release only when the agent states that the host has no task list tool, and write that statement into the report.
3. **Any reason replaces a baseline.** The run passed `none:` with the reason that before-images come later, once per unit. Fix: accept `none:` only for a run with no screen or output to compare, and give a multi-unit run a baseline rule of its own (see below).
4. **One `begin` covers many units.** The baseline rule was tested once for four units. This goes away with the delivery playbook below.

## Faults in the evidence

5. **No report was built.** Unit 1 has 18 after-images and no `report.html`, `summary.md`, or verdict. The images went to a separate branch and were linked from the pull request. Fault 1 is the cause. Check after that fix that the report step runs.
6. **Before and after show different screens.** The before-image is an existing story with another customer name and other content. The after-image is a new story. Fix in `playbooks/evidence-and-pr.md`: both sides use the same story or route, the same data, and the same viewport. A story that is new in the change is built first, then captured on both sides.
7. **Stale evidence stays in the folder.** `kund-2431/treatment` holds images from before a fix round, beside `after`. Fix: a new capture replaces the old folder, or the old one is renamed with the commit it shows. The report names the one folder it was built from.
8. **The evidence folder is not ignored by git.** A builder left screenshots in its worktree, where a `git add -A` would have committed them. Fix: `begin` checks that `.agent-os/evidence` is ignored and says how to ignore it when it is not.

## Design change: check per unit, evidence for the whole

The user's point: a verdict given after unit 1 can be false after unit 3, and the time spent on it is wasted. pstack avoids this by binding each verdict to one patch and landing every pull request on trunk by itself. That does not fit work where one unit alone is half a feature and trunk changes only through one reviewed pull request.

Split what is called evidence today into two things.

- **Check per unit.** Tests, an independent review, and one line in the run log. No verdict, no images for the user. It answers one question: can the next unit build on this one.
- **Evidence for the whole work.** One report on the last commit of the project branch. Before is the base branch and after is the project branch, captured from the same stories at the end. Every unit's requirements are tested again against the finished code, with one verdict per requirement. The report is void when the branch changes afterwards, which `evidence-report.mjs --check` already enforces for a single run.
- **The exception.** A unit that cannot be undone, such as a purge of data, gets full evidence before it merges.

## New playbook: deliver several units

`playbooks/multi-unit-plan.md` stops at the plan and `playbooks/land.md` handles one pull request. Nothing covers delivery of several units. The run invented it: a project branch, a worktree per unit, a run log, a claim on each issue. Write that down as a playbook, with these rules.

- One `begin` per unit, or one command that opens the next unit, so the hook knows which unit is live.
- The run log is a named file with a fixed table: unit, issue, branch, pull request, check result, next step.
- The base branch is recorded at the start, for the before side of the final report.
- The check per unit and the final evidence follow the split above.
- The stop rule asks for the final report only when the last unit is merged into the project branch. Before that it asks for the run log to be current.

## The redesign rule did not reach the builders

`principles/redesign-from-the-requirement.md` asks what the code would look like if the requirement had been known on day one. The coordinator read it once. None of the 15 subagent briefs names it, and the session never read `tools/quality-ratchet.md` or `tools/architect.md`. The reviewer was not asked to judge it either. So nothing checked that the code got more maintainable, and whether it did is unknown.

- The delivery playbook puts the target shape of each unit into the builder's brief, taken from `tools/shape.md`.
- The reviewer's brief asks the principle's test as a question with a required answer: would a reader who never saw the old code guess that this requirement arrived late.
- The final report has one line per unit for what the unit removed or reshaped, or `extend as is` with the reason.

## The entry picks a journey, not one playbook

The design said the user states a goal and not a workflow. The package was built as 21 separate playbooks, and the entry matches a goal to exactly one of them. A goal that spans several is then the user's job to chain, which is the workflow choice the design removed. The user pointed this out on 2026-12-01.

Seven journeys cover the 21 files. Each playbook is a stage in one.

| Journey | Stages |
|---|---|
| It is slow | `runtime-forensics` or `trace-forensics`, then `perf-issue`, then `hillclimb` |
| It is broken | `runtime-forensics` or `trace-forensics`, then `bug-fix` |
| Something new | `investigation`, then `prototype`, then `feature` |
| The work is large | `initiative` or `multi-unit-plan`, then the delivery playbook for several units |
| The code should be cleaner | `refactoring`, then `visual-parity` when a screen is touched |
| The work is interrupted | `pause-safely`, then `session-pickup` |
| The beta changes | `authoring-a-skill`, then `eval` |

`autonomous-run` and `figure-it-out` are ways to run any journey. `evidence-and-pr`, `tend-pipeline`, and `land` are the shared exit for every journey that changes code.

- The table in `SKILL.md` lists journeys. The entry picks the journey and the stage the goal starts at, and says so in its first three lines.
- A stage ends by naming the next stage and what it hands over: the diagnosis, the measurement, the decision, the plan. The run goes on into the next stage when the goal asks for it. It stops and asks only where the entry's rule on decisions says so.
- Add the handovers no file states today: `trace-forensics` to `perf-issue` and `bug-fix`, `investigation` to `prototype`, `multi-unit-plan` to the delivery playbook, `refactoring` to `visual-parity`, `pause-safely` to `session-pickup`. The others are already in the files.
- One evidence folder and one report per journey, not per stage. This is the same split as the design change above: a check when a stage ends, evidence for the whole.
- The hook's `begin` takes the journey and the stage, so the baseline is saved once at the stage that first changes code.
- Keep the playbook files. They stay the unit that is written, tested, and marked built.

## Remove the quality ratchet tool

`tools/quality-ratchet.md` is named on one line in `SKILL.md` and is a step in no playbook, so the run never read it. Four of its five steps repeat `principles/redesign-from-the-requirement.md`, `principles/subtract-before-you-add.md`, `tools/deslop.md`, and the scope rule in `SKILL.md`. Lint and the type check already fail when they get worse. The line count is a weak signal.

- Delete the tool and its line in `SKILL.md`. Update `NOTICE.md` and the README count of tools.
- Move its two checks that nothing else makes into the reviewer's brief, as questions with a required answer: which suppressions, casts, and skipped tests did the change add, and which dependencies, each with the reason. Both are counted from the diff at the end, with no measurement before the first edit.
- This applies to the beta only. In agent-os itself `quality-ratchet` is a skill that starts unasked, and nothing else asks its question there.

## Smaller notes

- All builders and reviewers ran on the most expensive model, and builders were 55 percent of the user's usage. `worker.md` or the brief should say when a cheaper model fits.
- Unit 1 was 32 commits and about 3,500 added lines in 90 files. `tools/shape.md` should say when a unit is too large to review as one.
- The earlier claim in this package that no playbook covers several units was wrong for planning and right for delivery. Correct the README table when the new playbook is written.

## Order

Faults 1, 2 and 8 first, since they are small and make the hook honest. Then the journeys, the design change, and the new playbook together, since they change the same table in `SKILL.md` and faults 3, 4, 5 and 6 depend on them. Run the result on the remaining e-forms units or on the next real task before anything is called fixed.
