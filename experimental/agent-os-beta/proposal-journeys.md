# Proposal: journeys in the form pstack uses

Written 2026-12-01. A proposal to discuss. No file under `skills/` or `scripts/` is changed by it.

Source: pstack 0.15.48, commit b7b93c3. Read in full for this: `skills/poteto-mode/SKILL.md` and the playbooks `bug-fix`, `feature`, `perf-issue`, and `opening-a-pr`. Read as step lines only: the other playbooks this proposal covers. Not read again: `autopilot-full`, `autopilot-stack`, `worktree-cleanup`. pstack is one person's published way of working. We have read it and never run it.

## The form

pstack has three layers. This proposal copies them and puts the journeys on top.

1. **Triggers in the entry.** A short list of situations and what each one requires, whatever the playbook. A trigger is not optional.
2. **Steps in the playbook.** Few, numbered, done in order. A tool stands in the step that needs it, with the condition that calls for it.
3. **Principles by situation.** Each principle has one line that says when it applies. A step names a principle only when the step is the exact case the principle describes. The reply names each principle that changed a decision.

A journey is a row of playbooks. The entry picks the journey and the stage the goal starts at. A stage ends with a line that says what it hands over and to which stage.

## Triggers for the entry

The last column says which file must carry the trigger. A builder reads only `worker.md` and its brief, so a trigger that fires while code is written does nothing in the entry alone.

| Situation | What it requires | Lands in |
|---|---|---|
| First message of a run | `tools/restate.md`: the goal, the smallest change that meets it, the check that decides done | entry |
| Any subagent brief | First line reads `worker.md` | entry |
| A choice that running something would settle | `playbooks/prototype.md`, not a question to the user | entry |
| Earlier work on the same topic may exist | `tools/recall.md` | entry |
| Code | Name the data shape first, per `principles/data-shape-first.md` | entry, and the shape goes into the brief |
| Code that crosses a function boundary | `tools/architect.md` | entry |
| Code with several valid shapes | `tools/arena.md` | entry |
| Many slices of the same kind of work | `tools/swarm.md` | entry |
| Code in a language `tools/language-rules.md` covers | That file, before the first line | `worker.md` |
| A test to write or to pick | `tools/proportional-testing.md` | `worker.md` |
| A number you measured | `tools/benchmark-checklist.md`, per `principles/explain-the-number.md` | entry and `worker.md` |
| Anything a user sees | The project's verify skill, or `tools/drive-ui.md` and `tools/drive-cli.md` | entry |
| The verify skill fails to start the app | `tools/maintain-verify-skill.md` | entry |
| A change the user calls risky, or a design someone contests | `tools/blast-radius.md`, then `tools/interrogate.md` | entry |
| Before the report | `tools/deslop.md`, then `tools/no-comments.md` | entry |
| Before the report | `tools/check.md` by a subagent that did not write the code | the reviewer's brief |
| Text a person will read | `tools/plain-voice.md`. For a document, `tools/technical-writing.md` | entry and `worker.md` |
| Work that is long or runs with the user away | `tools/decision-log.md`. When the user returns, `tools/catch-up.md` | entry |
| The user corrects you | `tools/record-lesson.md` | entry |

A trigger is still text. The entry already says to run `tools/deslop.md` and `tools/no-comments.md` before the report, and the coordinator in the e-forms run opened neither file. What its subagents opened was not checked. Two things make a trigger more than text. The reviewer's brief asks whether each trigger that applied was followed, with a required answer. The report lists the tools the run used, so a missing one shows.

The entry is 11,016 characters today and the lint allows 18,000. The trigger table and the journey table add about 3,000.

## Journey 1 and 2: it is slow, it is broken

Both start with a diagnosis when the cause is unknown, and skip it when the user already has one.

### runtime-forensics

**You own the diagnosis. You measure the running process. You do not theorize from source.**

1. Capture the signal from the running process with the verify skill: a profile, a heap snapshot, or a trace. Save the file.
2. Reduce it to the cause. Parse a large file in a subagent, per `principles/guard-the-context.md`.
3. Prove the mechanism with a probe in the running process.
4. Map the finding to a file, a symbol, and a line.

Hands over: the cited diagnosis and the capture, to `perf-issue` when the symptom is time and to `bug-fix` when it is a fault. Goes on when the goal asked for a fix.

### trace-forensics

**You own the diagnosis from a capture that already exists.**

1. Identify the format and load it. Parse a large file in a subagent, per `principles/guard-the-context.md`.
2. Turn the capture into a table you can query before you read it.
3. Narrow to the cause.
4. Map the hot frame to source, or say that the capture carries no symbols.
5. With a second capture from before, compare the two. With one, call the finding a hypothesis.

Hands over: the same as `runtime-forensics`. This handover is new. pstack states it and the beta dropped it.

### perf-issue

**You own the measurement. Every fix is tied to a number you measured.**

1. Capture a baseline with the verify skill. The trigger for a measured number applies to it and to every later number.
2. Read the code to form hypotheses. Try the seven mantras in order, cheapest first, and stop at the first that meets the target.
3. Plan the fix from the measurement. Hand it to one subagent and read the diff. Measure again after each attempt, per `principles/verifiable-units.md`.
4. Compare the two captures as numbers.
5. Run the shared exit, with the two measurements as baseline and treatment.

Hands over: to `hillclimb` when the target needs many attempts. It hands over the frozen measurement and the baseline.

### hillclimb

**You own the metric and the honesty of the experiment. Subagents make the attempts.**

1. Understand the workload. Fix one metric, the direction, and a stop rule with a target and a minimum number of attempts.
2. Build the measurement, show that it tells cases apart, then freeze it, per `principles/build-the-tool.md`.
3. Open the log. This is the trigger for long work.
4. Give each hypothesis a mechanism. Order them by the mantras in `perf-issue`.
5. Loop, one hypothesis per round. Keep the change when the metric moved, and revert it when it did not.
6. On a plateau, change category or combine near misses. Correctness and simplicity outrank the number, per `principles/smallest-change.md`.
7. Stop when the stop rule is met. Never relax it.
8. Run the shared exit.

### bug-fix

**You own the diagnosis and the proof. A subagent writes the fix.**

1. Reproduce the defect yourself with the verify skill. Save the failing result as the baseline.
2. Find the cause by elimination, per `principles/fix-root-causes.md`. Start from the handed-over diagnosis when there is one. Use `tools/why.md` when the defect looks like a regression. Confirm the cause that survives with a run. When two fixes built on one assumption have failed, read `principles/attack-the-premise.md`.
3. Plan the fix. Hand it to one subagent with the cause, the files, and the reproduction that must pass.
4. Run the same reproduction yourself. It must pass. List each other place that has the same fault.
5. Order the commits so the failing reproduction lands before the fix, per `principles/verifiable-units.md`. Use `tools/failing-test-first.md` when a cheap test can show the defect, and skip it when the test would be costly.
6. Run the shared exit.

Six steps, as in pstack. The beta has nine. The three extra are kept as lines inside steps 2, 3 and 4.

## Journey 3: something new

### investigation

**You own the answer. You change no file.**

1. Read the code the question is about with `tools/how.md`. For a question about motive, add `tools/why.md`.
2. Write the answer: how it works, where things live, what surprised you. For a choice between options, a recommendation and a table.
3. Open each cited line and drop what you cannot confirm.

Hands over: the cited account, to `prototype` when a choice is open and to `feature` when the path is clear. The handover to `prototype` is new.

### prototype

**You own the decision, not the code. The prototype is thrown away.**

1. Name the decision. With no decision to make, go to `feature`.
2. Gather references when the design space is open. Skip this when the direction is set.
3. Build in a scratch folder with the lightest thing that shows the idea.
4. Put alternatives behind one switch, per `principles/compare-prototypes.md`.
5. Observe each variant with the verify skill. The observation is the test.
6. Present the variants, what each costs, and a recommendation.

Hands over: the chosen direction, to `feature`. A choice about what the product does waits for the user.

### feature

**You own the design and the proof. A subagent writes the code.**

1. Read the code the change touches.
2. Decide the shape. The triggers for code apply here.
3. Write the four lines on what blocks, what can run side by side, what state is shared, and the smallest safe split. For shared state, read `principles/separate-shared-state.md`.
4. Hand the code to one subagent with the files, the shape per `principles/model-the-domain.md`, and the check.
5. Check the behavior on the real thing with the verify skill.
6. Order the work in small commits, per `principles/verifiable-units.md`.
7. Run the shared exit.

## Journey 4: the work is large

### initiative

**You own the intent, the spec, and the plan. You write no product code.**

Use this stage when someone other than the user must agree to the product decisions.

1. Read what already answers the goal: policy, earlier intents, tracker items, code.
2. Find the need behind the wish, one question at a time.
3. Write `intent.md`, then `spec.md` with `tools/plan.md`, then `plan.md` with `tools/shape.md`. On the user's yes to sketches, run `tools/design-sketch.md`.
4. Give each file a revision number and mark a file built on an older revision as stale.
5. Stop and hand the three files to the user.

Hands over: the plan with its units, to the delivery stage, on the user's yes.

### multi-unit-plan

**You own the plan, not the code.**

Use this stage when a plan the user alone approves is enough.

1. When the change is one or two files, skip the plan and go to `feature`.
2. Settle open questions with `prototype`.
3. Write the plan: the units in the order they land, what each waits for, and the files each may touch. One unit is one change, per `principles/verifiable-units.md`.
4. Give each unit a live check with a scenario and what counts as a pass.
5. Stop and hand back the plan path.

Hands over: the same as `initiative`. This handover is new.

### deliver-units, a new playbook

**You own the order, the run log, and the evidence for the whole. Subagents build and review each unit.**

1. Record the base branch and open the run log: unit, issue, branch, pull request, check result, next step.
2. For each unit in order, run `feature` steps 1 to 6 in the unit's own worktree. Put the unit's target shape in the builder's brief.
3. End each unit with tests and a review by a subagent that did not write it. Write one line in the run log. Give no verdict and capture no images for the user.
4. Give a unit that cannot be undone the full shared exit before it merges.
5. When the last unit is in, run the shared exit once on the last commit. Record one video of the app on the project branch that shows every view the units touched. Test every unit's requirements again.

## Journey 5: the code should be cleaner

### refactoring

**You own the contract. The structure changes. The behavior does not.**

1. Pin the behavior with a test, a snapshot, or a script, and save its output as the baseline.
2. Name the structure the code is missing, per `principles/model-the-domain.md`.
3. Name the target, per `principles/redesign-from-the-requirement.md`.
4. Subtract first, per `principles/subtract-before-you-add.md` and `principles/smallest-change.md`.
5. Hand the edits to one subagent, in small steps that keep the pin green. For a changed internal interface, read `principles/migrate-then-delete.md`.
6. Run the pin again. Its output must equal the baseline, per `principles/prove-it-works.md`.
7. Revert the change when no reader has less to trace, per `principles/minimize-reader-load.md`.
8. Run the shared exit.

This is the one playbook where pstack names a principle in almost every step. The beta already matches it.

Hands over: to `visual-parity` when the change touches a screen. This handover is new.

### visual-parity

**You own pixel-exact equality. The baseline is the specification.**

1. Capture every state of each component with the verify skill, before any change.
2. Hold the rules: no change to the capture tool, none to the baseline, no restructuring to make a diff pass.
3. Move one component at a time, shared parts first, per `principles/separate-shared-state.md`.
4. Diff each capture against its baseline with a script. One pixel is a fail.
5. Run the shared exit per component or per safe batch.

## Journey 6: the work is interrupted

### pause-safely

**You own a clean stop.**

1. Stop at a safe point and stop what you started.
2. Take no action that cannot be undone.
3. Make the work durable. Commit work in progress only on the user's yes.
4. Write the note for the agent that resumes, in the evidence folder.

Hands over: the note and the log, to `session-pickup`. This handover is new.

### session-pickup

**You own the point where work resumes. You do not redo what was done.**

1. Find what the earlier session left. Parse a long transcript in a subagent, per `principles/guard-the-context.md`.
2. Rebuild the state from it.
3. Compare planned with done and name the point to resume from.
4. Check the inherited claims on the real thing, per `principles/prove-it-works.md`.

Hands over: to the journey and stage the work stood at.

## Journey 7: the beta changes

### authoring-a-skill

**You own the file's voice.**

1. Start from a run where an agent did the wrong thing.
2. Write the file in the form its kind requires, per `writing-contract.md`.
3. Name the file from the place that should lead to it: a journey, a step, or a trigger.
4. Run the lint, then run the file once on a real task.

Hands over: to `eval` when the file changes one that already works.

### eval

**You own the experiment. Candidates must not know they are tested.**

1. State the variant and write the criteria for the judge only.
2. Give each candidate its own folder and one prompt that reads like an ordinary request.
3. Start the candidates side by side and one blind judge, per `tools/arena.md`.
4. Check what each candidate did from the files it opened.
5. Read every output yourself.

## Ways to run a journey

`autonomous-run` and `figure-it-out` are not journeys. Each one wraps a journey.

### autonomous-run

**You own the stop condition. You define done, then drive to it.**

1. State the stop condition as a check that passes or fails.
2. Agree the limits before the user leaves: the branch, what you may commit, when to give up. Nothing is pushed, merged, or sent.
3. Pick how the run continues: the task list in an open session, or the host's way to repeat a prompt.
4. Each round makes the smallest change the evidence supports and keeps it only when the check moved. The trigger for long work gives the log.
5. Fix a discovery that serves the goal as its own unit.
6. A plateau is not a stop. Report a real dead end. Never relax the stop condition.
7. Run the shared exit.

Seven steps against pstack's six. Step 2 is the beta's own, because pstack pushes and merges while the user is away.

### figure-it-out

**You own the design of the run. No journey fits, so you write one before any code.**

1. State done as a check, count the work, and pick how careful to be.
2. Show the user the framing and the cost before a run of several hours.
3. Write the list of phases, riskiest unknown first, each with its check built before the work.
4. Run each unit as an experiment, with a second subagent that checks it.
5. Check the whole against the check from step 1 on the real thing.
6. Run the shared exit.

Six steps against the beta's ten. The steps on what runs side by side and on logging are covered by the triggers. pstack keeps this as a skill outside the playbooks, and that file was not read for this.

## The shared exit

### evidence-and-pr

**You own the proof. The user judges the work from the report, not from the diff.**

1. List the claims, one per thing the user asked for and one per discovery you acted on.
2. Run `tools/verify-claim.md` for each claim. With no verify skill in the project, offer `tools/create-verify-skill.md`.
3. Record one video of the real app that shows every view the change touches, with subtitles and a calm pace. Watch it yourself. Where the journey saved a baseline, show it beside the result.
4. Name the one fact the change's safety rests on, prove it, and add it as a claim.
5. Build the report with `tools/evidence-report.md` from one folder, and name that folder in the report.
6. Stop and hand the report to the user.
7. On the user's yes, commit in small ordered commits, push, and open the pull request.

Step 3 follows the decision in the notes: one video per pull request and no before side. Step 5 carries two fixes from `fix-list.md`: no stale folder beside the current one, and one report per journey. The reviewer's questions from that list go into the reviewer's brief.

### tend-pipeline and land

Both keep their steps. They were written from this project's own pipeline and merge rules, and no run has tried them.

pstack differs here on purpose. Its `opening-a-pr` opens a ready pull request at the end of every playbook without asking, and its `shipping` playbook merges on a verifier's verdict. Its `babysit` stops where the person's call begins. The beta asks the user before each push and each merge, so its own three files stay.

## Where each tool stands

| Place | Count | Tools |
|---|---|---|
| A trigger | 21 | `restate`, `recall`, `architect`, `arena`, `swarm`, `language-rules`, `proportional-testing`, `benchmark-checklist`, `drive-ui`, `drive-cli`, `maintain-verify-skill`, `blast-radius`, `interrogate`, `deslop`, `no-comments`, `check`, `plain-voice`, `technical-writing`, `decision-log`, `catch-up`, `record-lesson` |
| A step | 9 | `how`, `why`, `failing-test-first`, `plan`, `shape`, `design-sketch`, `verify-claim`, `evidence-report`, `create-verify-skill` |
| Asked for by name | 6 | `teach`, `sharpen`, `reframe`, `personal-mode`, `formal-verification`, `maintain-formal-verification` |
| The improvement loop | 2 | `correct` when the hook says a review is due, `reflect` when the user starts it on one session. See the notes |
| Remove | 1 | `quality-ratchet`. See `fix-list.md` |

Thirteen tools were named by no playbook step and no other tool. Ten of them now stand in a trigger: `arena`, `check`, `language-rules`, `maintain-verify-skill`, `no-comments`, `proportional-testing`, `recall`, `record-lesson`, `swarm`, `technical-writing`. `teach` stays a tool asked for by name. `reflect` waits for a decision. `quality-ratchet` goes.

## Where each principle stands

| Place | Count | Principles |
|---|---|---|
| A step | 14 | `fix-root-causes`, `attack-the-premise`, `verifiable-units`, `build-the-tool`, `smallest-change`, `compare-prototypes`, `separate-shared-state`, `model-the-domain`, `redesign-from-the-requirement`, `subtract-before-you-add`, `migrate-then-delete`, `prove-it-works`, `minimize-reader-load`, `guard-the-context` |
| A trigger | 2 | `data-shape-first`, `explain-the-number` |
| The entry's list by situation only | 8 | `converge-on-the-target`, `experience-first`, `idempotent-operations`, `proceed-then-present`, `guard-at-the-boundary`, `types-reject-bad-states`, `test-behavior`, `encode-the-lesson` |

The eight in the last row are the ones a run is least likely to open. pstack keeps most of its principles there too. `verifiable-units` and `build-the-tool` return to the steps where pstack names them and the beta had dropped them.

## Commands outside a run

Decided with the user on 2026-12-01. Tools, playbooks, and principles stay plain files that an agent reads by path. No file starts by itself, so nothing fires while the user does other work. This is what pstack does in practice: its skills carry a name and a description, the host may not start them, and its entry reads them by path.

An earlier agent-os version turned automatic start off for its skills, and agents then reported that they could not run them. That does not come back here. An agent never needs the host's skill tool for these files. It opens the file.

The user still needs a way to start a tool without a run. Each tool in the list below gets a thin skill the host can see.

- The file is `skills/<name>/SKILL.md` with a name, a description of 30 words or fewer, and automatic start turned off. In Codex the same folder gets `agents/openai.yaml` with `allow_implicit_invocation: false`.
- Its body is one instruction: read `skills/work/tools/<name>.md` and follow it. The tool file stays the only place the method is written.
- A command opens no run and the hook stays silent. The entry's rule on what is never done without the user's word still holds, and the thin skill says so.

Proposed commands, ten at first:

| Command | Why it is useful with no run |
|---|---|
| `how` | A question about how the code works |
| `why` | A question about why it was built this way |
| `teach` | An explanation at the person's pace |
| `check` | A review of a change someone else wrote |
| `recall` | Where recent work on a topic stands |
| `catch-up` | What changed and what waits for the user |
| `sharpen` | A better prompt before a run starts |
| `reframe` | The expert words for what the user describes |
| `personal-mode` | Run once to write the user's own rules |
| `create-verify-skill` | Run once per project |

The lint gets one more rule: every file under `tools/`, `playbooks/`, and `principles/` is named by a trigger, a step, or this list. A file that nothing names fails the lint.

## Notes before the rebuild

From the gap review with the user on 2026-12-01. Nothing here is designed in detail yet. The rebuild is planned on paper first. The user tests for one to two weeks after it.

1. **The hook records what a run opened.** Accepted. The hook logs each file under `tools/`, `playbooks/`, and `principles/` that a run opens, and the journey and stage the run is in. The report shows the list. After a few runs the logs show which steps and tools are used in practice.
2. **Nothing in the proposal has run.** Known. A test round on the current beta is under way. Decided: every playbook is rewritten in one go, and the user then tests the whole for one to two weeks.
3. **Where a journey stops.** Decided: the run ends at the stage where the check from its first three lines passes. Going past that stage needs the user's yes. The log from note 1 shows where each run stopped.
4. **Where the run's state lives.** Decided: the journey, the stage, and the baseline path live in the run log in the repository, not in the session's temp folder, so a new session can resume. The fault that the hook cannot see other worktrees belongs here.
5. **Video first, the service later.** Decided on 2026-12-01: the service below waits. First the beta must produce local videos a person can follow.
   - One video per pull request. When the change has several views, the video shows all of them, as clips joined into one.
   - No before side in the video. Subtitles and a calm pace explain what was done.
   - The video shows the real app, not Storybook. Decided: in e-forms the verify skill logs in through agent-id, the local mock identity provider with test personas. The project rule that sends agents to Storybook is rewritten with note 7.
   - The verify skill records while it drives the app. The subtitles are a text track written from the claim list and the time each step ran.
   - `report.html` plays the video above the claims and their verdicts.
   - What this does to the baseline rule: a baseline is still saved where it is the proof, which is the failing reproduction in `bug-fix`, the first measurement in `perf-issue` and `hillclimb`, the pin in `refactoring`, and the captures in `visual-parity`. For `feature` it is no longer required, and the hook's `begin` asks for it by journey and stage. The fix in `fix-list.md` about the same screen on both sides then applies to those journeys only. Confirmed by the user.

   **How evidence reaches other people, on hold.** The user's idea, specific to their team: a small support service in the team's cluster takes the run's information and one or more videos, shows them on a page, and lets people comment there. A pull request links to that page. Only people inside the VPN reach it. Not designed yet. What it means for the beta, as a proposal:
   - The beta stays generic. It gets one setting per project for where a report is published. The default is the local file. A project names its own target, and the team's service is one such target.
   - Publishing is a step of its own after the report is built, and it needs the user's yes or a line in the project's policy, since it sends content to another system.
   - The page shows the commit the evidence was built from, so a reader sees when the pull request has moved past it.
   - The verify skill records the video. Whether it records per claim or per run is open.
   - Open: who uploads, the agent or the pipeline. Whether comments belong on the page or stay in the pull request. How long evidence is kept. Whether the rule that screenshots with test personas stay local allows a page inside the VPN.
6. **Subagents.** Decided: the roles and model levels below are the starting point.
7. **The regular agent-os plugins and policies.** Decided: when the beta goes live for testing, the regular plugins are retired. The global policy and each project's own policy, the e-forms one among them, are rewritten for the new way of working. Not started.

The list of what is never done without the user's word stays text. Decided: text has been enough for the user so far, and no hook guards it. One smaller point stays open: it is unverified whether the hook recognises the desktop app's task list tool.

### Improvement over time

The user wants the package to improve by itself over time. `correct`, `reflect`, and `record-lesson` were compared line by line on 2026-12-01. All three stay. They differ in when they run and in what they change.

| Tool | When | Reads | Changes |
|---|---|---|---|
| `record-lesson` | The moment the user corrects the agent | This conversation | The project's policy file or the user's own rules |
| `reflect` | When a run ends | The whole session | This package's own files |
| `correct` | Now and then, over many runs | Commits, reverts, review comments | The repository, so the mistake cannot be made |

None of them starts by itself today, except `record-lesson` through its trigger.

The user's concern: every task is new, so a loop that writes a lesson after every run fills the package with rules that fit one task. The loop below counts and does not write. Decided on 2026-12-01.

- **A run leaves numbers, not lessons.** When a run ends, the hook appends one line to `~/.agent-os/runs.jsonl`: the date, the project, the journey and its stages, the files the run opened, each subagent's role and model, how many times a stop was refused, and how many times `record-lesson` ran. No agent writes prose here and the user is shown nothing.
- **The count lives in that file.** The file also holds a line for each time `correct` ran. The number of runs since the last such line is the count. When a run opens and the count has reached five, the hook adds one sentence to the run's context, and the reply ends with one line that says a review is due. Nothing starts by itself.
- **`correct` reads the lines.** A pattern counts once it shows in two runs or more: a step that was skipped, a tool that no run opened, a stage where stops were refused, the same correction twice. One task's own facts never reach it, because one run is one line.
- **A change must pay for itself.** `correct` proposes the strongest fix that works, a lint or a hook rule before text. A new line of text replaces or merges with an old one. The size limits in the lint keep the files from growing. A rule whose mistake can no longer happen is deleted.
- **Every edit waits for the user's yes.**
- **`reflect` is not a step of the shared exit.** It stays a tool the user starts on one session that went wrong. This replaces the earlier proposal in this file.

## What changes against today

- The entry gets the trigger table. Today it has two triggers in one sentence.
- `worker.md` and the reviewer's brief carry the triggers that fire inside a subagent.
- Five handovers are written into the playbooks.
- `bug-fix` goes from nine steps to six, `investigation` from six to three, and `figure-it-out` from ten to six.
- One playbook is new: `deliver-units`.
- The hard rules stay where the hook can see them: the task list, the baseline, the report. A step in a playbook is still text, and the test runs showed that text alone is skipped.
