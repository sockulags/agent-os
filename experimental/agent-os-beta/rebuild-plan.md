# Rebuild plan

Written 2026-12-01 with `skills/work/tools/plan.md` and `skills/work/tools/shape.md`. A plan only. No file under `skills/`, `scripts/`, or `hooks/` is changed by it.

The decisions behind it are in `proposal-journeys.md`, section "Notes before the rebuild". The faults it answers are in `fix-list.md`. This file does not repeat them. Where the three files disagree, the notes win, then this plan, then the steps in the proposal, then `fix-list.md`.

## Outcome

The user states a goal. The entry picks one of seven journeys and the stage the goal starts at, carries the goal through the stages, and ends in evidence the user can judge: a video of the real app with subtitles, a report with one verdict per claim, and one line in a log that says what the run did.

## Boundaries

- Every playbook is rewritten in one go. The user tests the whole for one to two weeks afterwards.
- The rebuild happens in its own git worktree on a new branch, `agent/beta-journeys`. The user runs test rounds on the current beta from this folder, and a session loads the hook from disk on every call. The current folder stays untouched until the user switches.
- Step zero: `fix-list.md`, `proposal-journeys.md`, and this file are committed on the user's yes before the worktree is made. They are untracked today, and a new worktree would not carry them.
- Nothing is pushed and no pull request is opened without the user's yes.
- The published package is not touched: `plugins/`, `cli/`, and the root `policy.md` stay as they are.
- The e-forms repository is touched only by unit 8, on its own branch there.
- The service for sharing evidence is out of scope.

## Kept, replaced, moved, removed

| Part | What happens |
|---|---|
| The 24 principle files | Kept as they are |
| The tool files | Kept, except the ones units 5 and 7 name |
| `writing-contract.md`, `scripts/lint-contract.mjs` | Kept and extended |
| `scripts/evidence-report.mjs` | Kept and extended |
| `scripts/gate.mjs` | Replaced in two steps, units 1 and 2 |
| `skills/work/SKILL.md` | Replaced |
| `skills/work/worker.md` | Replaced by a common part and one part per role |
| The 21 playbook files | Rewritten. One is added |
| Session state in the temp folder | Moved into the repository's evidence folder |
| `tools/quality-ratchet.md` | Removed |
| The `--baseline` flag for every run | Removed. A baseline is required by journey and stage |

## What a person sees change

| What | State |
|---|---|
| The first lines of a reply name the journey, the stage, and the check for done | Decided |
| A reply at a stage boundary says what is handed over and whether the run goes on | Decided |
| `report.html` opens with the video, then the claims and verdicts, then the tools the run opened and the subagents it started | Order decided. Layout left to the build |
| A reply ends with one line when a review of the package is due | Decided |
| Ten commands appear in the host's list | Decided |
| The video: its pace, how long a caption stays, how views follow each other | Left to the build, judged by the user in the test period |

## Acceptance for the whole

- Given the goal "this page is slow, make it fast", when the run starts, then the reply names the journey for slow code and the diagnosis stage, and the run goes on into `perf-issue` without a question.
- Given the goal "why is this page slow", when the diagnosis is done, then the run stops and says that a fix is the next stage.
- Given a run that stopped yesterday, when a new session opens in the same project, then it reads the run's state and resumes at the stage it stood at.
- Given a run that edits files in another worktree of the same repository, when it tries to end with no report, then the stop is refused.
- Given a run with no task list call, when it sends the begin command a second time, then it is refused again.
- Given a finished run with several turns, then `~/.agent-os/runs.jsonl` has exactly one line for it, with the journey, the stages, the files opened, and each subagent's role and model.
- Given a run that delivers three units, when a turn ends after unit one, then the stop passes if the run log is current, and the report is asked for only after the last unit.
- Given five runs since the last review, when the next run opens, then its reply ends with one line that says a review is due, and nothing else starts.
- Given no run, when the user types the command for `how`, then the tool runs and the hook stays silent.
- Given a run whose step names `how`, then the agent reads the tool file, and no call to the host's skill tool is refused.
- Given a run that changed a web page, then its report plays a video of that page with a caption for each claim.
- Given a tool file that no trigger, step, or command names, when the lint runs, then it fails and names the file.
- Given a report, when a new commit lands on the branch, then `evidence-report.mjs --check` fails.

## Check for the whole

`node --test scripts/*.test.mjs`, `node scripts/lint-contract.mjs`, and `node scripts/validate-agent-os.mjs` from the repository root all pass. Then unit 10 runs the package for real.

## Units

The units are built in order, since each one uses names the one before it fixed. A change to the lint travels with the unit whose files it checks, so the lint passes after every unit. Each unit is one commit or a few on the branch.

### Unit 1: the hook knows the journey, the stage, and where the state lives

- **Outcome.** A run has a state file the next session can read. The begin command takes a journey and a stage. The hook sees edits in every worktree of the repository.
- **Change surface.** `scripts/gate.mjs`, `scripts/gate.test.mjs`, `hooks/hooks.json`, `scripts/install-codex.mjs`.
- **Target shape.** One state file per run at `.agent-os/evidence/<run>/run.json` in the main worktree, found through `git worktree list`. It holds a run id, the journey, the stage, the baseline path, the worktrees the run uses, and whether the run is open. The session file in the temp folder holds only which run the session is on. A table in the script says which journey and stage need a baseline, and which stage must end with a report. The `--baseline` flag and `insidePlans`' rule for files outside the project go away.
- **Stop rule.** A turn may end in the middle of a run. The stop asks for a current report only at a stage the table marks, and only when the run says its last unit is in. Before that it asks that the run log was written since the last edit. A run ends when the agent runs the script's end command, which the hook accepts only with a current report or at a stage that needs none.
- **A new session.** A prompt that starts with the command and names no goal lists the open runs in the project and the stage each stands at. The session joins one with the script's resume command.
- **Acceptance.** The lines under "Acceptance for the whole" on the journey, the resume, the worktree, the task list, and the three units. Also: begin fails when `git check-ignore` says `.agent-os/evidence` is not ignored, and its message says to add the folder to `.git/info/exclude`, which needs no commit in the project.
- **Check.** `node --test scripts/gate.test.mjs`, with a test per acceptance line and one that uses two worktrees.
- **Depends on.** Nothing.
- **Decisions.** The task list refusal repeats until a task list call is seen. It is released only when the agent states in the begin command that the host has none. The next stage is opened by the same command, with no new task list.
- **Risks.** The desktop app's task list tool is `mcp__ccd_turn__update_plan`, which the hook does not know today. With a refusal that never lets go, an unknown tool name locks the run. Add the name, match any tool whose name ends in `update_plan`, and keep the stated way out. Codex sends no hook call for its plan tool, so the refusal stays off there.

### Unit 2: the hook records what a run did

- **Outcome.** A finished run leaves one line in `~/.agent-os/runs.jsonl`, and a run that opens after five such lines is told that a review is due.
- **Change surface.** `scripts/gate.mjs`, its test, `hooks/hooks.json`.
- **Target shape.** `run.json` gains each file the run opens under `tools/`, `playbooks/`, and `principles/`, and each subagent start with role and model. When the run ends, the hook writes one line keyed by the run id. A stop that passes in the middle of a run writes nothing. A line of kind `review` resets the count. First check whether the stop event carries the path of the session's transcript. If it does, read the opened files and subagent starts from the transcript once at the stop, and do not call the hook for every read.
- **Acceptance.** The two lines on the log and the review under "Acceptance for the whole".
- **Check.** The test file, with the log path set through an environment variable.
- **Depends on.** Unit 1, for `run.json`.
- **Decisions.** The log holds names of the package's own files and the project's folder name. It holds no file content and no prompt text.
- **Risks.** A hook call per file read costs time on Windows, where each call starts a shell. That is why the transcript is tried first. In Claude Code the hook is called for a subagent's tool calls, since an early test run saw a refusal reach a subagent. Whether a subagent's reads are in the transcript the stop event names is unverified. If they are not, the line records only what the coordinator opened, and says so.

### Unit 3: the entry, the triggers, and the roles

- **Outcome.** `SKILL.md` lists journeys and triggers. A subagent gets the rules for its role.
- **Change surface.** `skills/work/SKILL.md`, `skills/work/worker.md`, a new `skills/work/roles.md`, new files `skills/work/workers/<role>.md`, and the entry checks in `scripts/lint-contract.mjs`.
- **Target shape.** The entry holds the journey table, the trigger table, the stop rule, the decision rules, and the principles by situation. The tool list goes, since every tool is named by a trigger, a step, or a command. `worker.md` is the common part, close to pstack's 257 words. Each role file adds what that role must do. A brief's first line names both files.
- **Acceptance.** The entry is under 18,000 characters. The builder file carries the triggers for language rules, tests, and measured numbers. The reviewer file carries the required questions, among them whether each trigger that applied was followed.
- **Check.** The lint. Its check of the principle list stays. Its check of paths in the entry now reads the trigger table and the journey table.
- **Depends on.** Unit 1, for the begin command's text.
- **Decisions.** The roles and levels are the table in `proposal-journeys.md`. `roles.md` names levels, and the host's own agent files name the models.
- **Risks.** A longer brief header gets skipped. Keep each role file under 150 words.

### Unit 4: the playbooks

- **Outcome.** 22 playbooks in the form `proposal-journeys.md` gives, each ending with what it hands over.
- **Change surface.** `skills/work/playbooks/`, and the playbook checks in `scripts/lint-contract.mjs`.
- **Target shape.** The steps in the proposal are the contract. A step keeps the detail the current file has where the proposal shortened only the count. `deliver-units.md` is new. `playbooks/README.md` lists journeys, stages, and states.
- **Acceptance.** Each file passes the playbook form in the lint. Each handover in the proposal is in a file. `bug-fix` has six steps.
- **Check.** The lint, extended in this unit to read the new table in `playbooks/README.md` and to require a handover line or the words that a playbook has none.
- **Depends on.** Unit 3, for the names of journeys and triggers.
- **Decisions.** `tend-pipeline` and `land` keep their steps. `evidence-and-pr` takes the video step and names one folder.
- **Risks.** Twenty-two files drift from the proposal. Build them from the proposal's sections in order and diff the step counts at the end.

### Unit 5: tools and the lint

- **Outcome.** No tool is named by nothing, and the lint proves it.
- **Change surface.** `skills/work/tools/`, `scripts/lint-contract.mjs`.
- **Target shape.** `quality-ratchet.md` is deleted. `check.md` takes the reviewer's required questions. `correct.md` reads `runs.jsonl` and writes the `review` line. `reflect.md` says it is started by the user on one session. `shape.md` says when a unit is too large to review as one. The lint gets one rule: every file under `tools/`, `playbooks/`, and `principles/` is named by a trigger, a step, the principle list, or the command list.
- **Acceptance.** The lint fails on a planted file that nothing names.
- **Check.** The lint, and a test for its new rules.
- **Depends on.** Units 3 and 4.
- **Decisions.** The command list is written in this unit as a file the lint reads. Unit 6 builds the skills from it.
- **Risks.** None.

### Unit 6: the ten commands

- **Outcome.** The user can start ten tools with no run.
- **Change surface.** Ten new folders under `skills/`, `scripts/install-codex.mjs`, and one lint check for the form of a thin skill.
- **Target shape.** Each `skills/<name>/SKILL.md` has a name, a description of 30 words or fewer, automatic start turned off, and one instruction: read the tool file and follow it, and never do what the entry's never-list forbids. The Codex installer copies them with `allow_implicit_invocation: false`.
- **Acceptance.** The two lines on `how` under "Acceptance for the whole", in Claude Code and in Codex. The second one matters most: a thin skill has the same name as the tool a step names, and the earlier agent-os version failed exactly there.
- **Check.** The lint, and one headless call per host in unit 10.
- **Depends on.** Unit 5.
- **Decisions.** The ten names are the list in `proposal-journeys.md`.
- **Risks.** A thin skill resolves the tool's path wrongly in Codex, where the skill is copied into the project. Use `plugin-root.txt` as the entry does.

### Unit 7: the report and the video

- **Outcome.** `report.html` plays one video with subtitles, shows the verdicts, and lists what the run opened and started.
- **Change surface.** `scripts/evidence-report.mjs`, its test, `tools/evidence-report.md`, `tools/drive-ui.md`, `tools/create-verify-skill.md`, `tools/maintain-verify-skill.md`.
- **Target shape.** `evidence.json` takes one video and one text track for the run. The report reads `run.json` for the tools and subagents. The three tool files say how a verify skill records: one browser session for all views so no clip has to be joined, a slowed pace, a caption drawn on the page for each claim, and the same captions written as a text track. A new build clears the folder it writes to.
- **Acceptance.** A report built from a sample folder plays the video and shows a caption. The tenth line under "Acceptance for the whole".
- **Check.** `node --test scripts/evidence-report.test.mjs`.
- **Depends on.** Unit 2, for the lists in `run.json`.
- **Decisions.** No tool for joining video files is added as a dependency. A caption on the page is part of the evidence video and never of a capture used for `visual-parity`. The unit ships a small reference script that records a page this way, and unit 10 uses it. The e-forms verify script already drives a browser through the project's own Playwright, which can record a session, so the method fits there. That script was read for this plan and not run.
- **Risks.** A video file is large. Keep it beside the report and out of the HTML. One browser session cannot switch persona without a new login. Record the login as part of the video.

### Unit 8: e-forms can be driven for real

- **Outcome.** In e-forms the verify skill logs in through agent-id, drives the app, and records the video.
- **Change surface.** In the e-forms repository: `.agent-os/verify/`, `.gitignore`, and the whole policy file, rewritten for journeys as decided.
- **Target shape.** The verify skill gets a launch that starts the app against agent-id and a drive that records. The Storybook path stays for single components.
- **Acceptance.** One command logs in as a test persona, opens the customer admin page, and leaves a video with captions. No line in the project's policy names a skill that is switched off.
- **Check.** That command, run by the user or with the user watching.
- **Depends on.** Unit 7.
- **Decisions.** Test personas only. A video stays on the user's machine, as screenshots do today.
- **Risks.** This is another repository with its own rules for branches and review. It is its own piece of work there and needs the user's go. The test period can start before it lands: begin works there once the evidence folder is in `.git/info/exclude`, and a report then has no video of the app.

### Unit 9: the policies for the test period

- **Outcome.** During the test, the user's sessions follow one policy written for journeys, and the regular plugins are off.
- **Change surface.** A new `policy.md` in this folder, `trial-policy.md`, `README.md`, `NOTICE.md`. The user's own settings and policy files are changed by the user or on the user's word.
- **Target shape.** The beta's policy keeps what still holds from the global policy: who decides what, evidence before claims, the language rules. It drops every rule that names a regular skill or a route. A short text says what to switch off and on, and how to switch back.
- **Acceptance.** No line in the beta's policy names a skill that is switched off.
- **Check.** A search for the regular skill names.
- **Depends on.** Units 3 and 4.
- **Decisions.** The root `policy.md` of the package is not edited.
- **Risks.** The installed global block is managed by the installer and is overwritten by the next install. Say so in the text.

### Unit 10: run it

- **Outcome.** The rebuilt package has run for real in both hosts, and the README says what happened.
- **Change surface.** `README.md`, `playbooks/README.md`, the map.
- **Target shape.** Headless runs in a scratch repository with a small web page: one goal that needs two stages and changes the page, one goal that must stop after the first stage, one resume in a new session, one run with three small units, one command with no run. In Claude Code and in Codex. The run that changes the page records a real video with the reference script from unit 7.
- **Acceptance.** Every line under "Acceptance for the whole" has been seen in a run or in a test, and the README says which.
- **Check.** The run logs and the `runs.jsonl` lines.
- **Depends on.** Units 1 to 7.
- **Decisions.** A fault found here is fixed before the user's test period starts.
- **Risks.** A scratch page proves less than e-forms does. The user's test period is the real proof.

## Order

0. Commit the three planning files on the user's yes, then make the worktree.
1. Units 1 and 2.
2. Units 3, 4, 5, and 6, in that order.
3. Unit 7.
4. Unit 10.
5. Unit 9, then the user switches to the new branch.
6. Unit 8, in e-forms, on the user's go.

The first unit free to build is unit 1.

## Open

1. Unit 8 needs the user's go and a branch name in e-forms.
2. Unit 9 changes how the user's own sessions behave. Who edits the user's settings and when is the user's call.
3. Whether a subagent's file reads are in the transcript the stop event names. Unit 2 finds out.
