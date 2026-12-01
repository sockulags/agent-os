# Agent OS beta

An experiment in a different way of working. You type one command and a goal. The command picks a journey and the stage your goal starts at. Each stage is a playbook that runs the tools its steps name, and the run ends in evidence you can judge without reading code.

The package was rebuilt around journeys on 2026-12-01. `rebuild-plan.md` is the plan, `proposal-journeys.md` holds the decisions, and `fix-list.md` holds the faults from the first real run. The state table and the test runs below describe the package before the rebuild, except where a line says otherwise.

This folder is not part of the published package. `npm` ships `cli/`, `plugins/`, and `policy.md` only, and the repository validator checks the two plugins under `plugins/`. Files here follow `skills/work/writing-contract.md`, not `.agents/skills/writing-skills/SKILL.md`.

## What the first run after the rebuild showed

One headless run in Claude Code on 2026-12-01, against a scratch repository with one small script. The goal needed two stages: a question about the code, then a new flag.

- The reply opened with the goal, the smallest change, the check, and the journey `something-new`.
- The run copied the seven steps of `feature` into the task list, began the stage, and handed the code to a builder whose brief opened with `worker.md` and `workers/builder.md`.
- The builder opened `tools/language-rules.md`, `tools/proportional-testing.md`, and `tools/failing-test-first.md`. Those three triggers stand in the builder's file, and all three were followed.
- The hook refused one stop that had no report. The run then built the report, and one line went to the log.
- The run did not begin the `investigation` stage. It answered the question and began at `feature`, so the log lists one stage. The entry now says to begin every stage.
- The run started no reviewer and opened neither `tools/deslop.md` nor `tools/no-comments.md`, although a trigger asks for all three before the report. The hook now refuses the stop of a run that changed files and started no reviewer. The two tools are still held by text only.
- The log line missed the files the builder opened and the playbook that was read before the stage began. Both are fixed: the scan reads the subagent files beside the transcript and starts where the session opened the run.

`scripts/record-video.mjs` recorded a real video the same day, of a small test page with three steps, with Playwright installed in a scratch project. The report played it. Two faults showed and are fixed. The caption sat at the bottom edge, under the player's controls, and now sits above them. A browser loaded no subtitle file beside a report opened from disk, so the captions now go into the page and are listed under the video.

Three more runs followed on 2026-12-01, each headless against a scratch repository.

- **A command with no run, in Claude Code.** `/agent-os-beta:how` answered a question about the code. The agent read `tools/how.md` by path, no skill call was refused, and the hook wrote no state.
- **A pause and a resume, in Claude Code.** The first try showed a fault: the pause ended the run and replaced its journey. A pause now keeps the journey and the stage, the end command is refused for a paused run, and a paused run writes no line in the log. The second try passed. A new session saw the open run, was refused the resume command until it had used the task list, resumed, and finished the work. That run started a reviewer and opened `tools/check.md` and `tools/no-comments.md`. Its line in the log lists nine files and the roles builder and reviewer.
- **Codex.** The run read the entry, named the journey, began the stage with `--no-task-list`, built the change, and built the report. Two faults showed and are fixed. The hook did not recognise the reviewer Codex started and refused the stop, so the reviewer rule now holds in Claude Code only. The hook refused `evidence-and-pr` as a stage, so the shared exit now fits any journey.

Those runs left three faults, and all three are fixed and were tried in one more run in Claude Code the same day.

- **A refused stop while a subagent worked.** A turn that ended while a subagent ran in the background was refused, three times in the resumed run. The hook now reads from the transcript whether a background subagent has reported, and lets the turn end until it has. The last run counts one refused stop, for a turn that ended with no report.
- **`tools/deslop.md` was never opened.** The hook now refuses the stop of a run that changed files and opened neither that file nor `tools/no-comments.md`, and `playbooks/evidence-and-pr.md` names both in its first step. The last run opened both, and `tools/check.md`.
- **No run passed a model.** `roles.md` now names the model to pass for each role, and the entry says to pass it. The last run named a model in all three subagent calls: the builder one level below the session's model, and the independent reviewer on `opus`. The log line carries the model each subagent really ran on, read from the file the host writes beside the transcript.

The last run also showed that the host can write one subagent call twice in a transcript. The scan now counts a call once.

Still open:

- That a file was opened does not show that its steps were followed. The hook checks the first and cannot check the second.
- The rules on the reviewer, the two cleaning tools, and the background subagent hold in Claude Code only. A Codex transcript names these things another way.

The last four things that had not run were run later the same day.

- **Codex after its two fixes.** The run began `feature`, opened `evidence-and-pr` as a stage, built the report, and ended with one line in the log and no refused stop. Its line listed no opened files, since a Codex transcript has another shape. The scan now takes the paths from the raw lines of such a transcript.
- **The nine other commands, in Claude Code.** `why`, `teach`, `check`, `recall`, `catch-up`, `sharpen`, `reframe`, `personal-mode`, and `create-verify-skill` each read their tool file by path. None called the host's skill tool, and the hook wrote nothing. `personal-mode` wrote no file, since nobody said yes.
- **`deliver-units`, in Claude Code.** A plan with three units was delivered in three commits. Each unit had a builder on a cheaper model and a reviewer on `opus`, and the run ended with one report and no refused stop. Two faults showed and are fixed. The run wrote no run log, since every turn ended while a subagent worked and the stop rule never asked for it. A run that delivered units now cannot open another stage with no run log, and the playbook names the file. A run name followed by `;` on the same shell line was read with the mark in it.
- **A video of a real app with a login.** In e-forms, a new `.agent-os/verify/app.mjs` starts the app, logs in as a test persona through agent-id, and records four views with captions. The report played it. The first recording held a login wait of 24 seconds and showed captions over pages that were still loading. The script now runs the whole plan once before it records, starts the recording already logged in, and draws a caption when the view has settled. That work is one commit on the branch `chore/verify-video` in the e-forms repository and is not part of this package.

After the user had watched the e-forms video, three things changed in both video scripts and in the report.

- **Subtitles as on film.** A caption is cut into short lines, two at most at a time, shown one after the other near the bottom while the view stays. Each line stays for its reading time. A long sentence is cut into parts of even length.
- **A text the view must show.** One caption in the first video named the wrong thing, since it was written before anyone had seen the view. A step now takes `expect`, and the run stops before any video exists when the view does not show that text. This was tried with the wrong caption and stopped it.
- **Read aloud.** The report has a button that reads each caption with a voice the browser has, and holds the video while a line is still being read. This was tried with a stand-in voice in a test browser: each line was sent to the voice in Swedish when the video reached it. Nobody has listened to a real voice yet.

The first real run, the e-forms epic on the package before the rebuild, ended on 2026-12-01 with all four units delivered and one pull request open. Its transcript showed a fault the rebuild had kept. The hook refused two stops and then let 24 turns in a row end with no report, since its count of refusals never started again. The count is now of refusals in a row, and it starts again after a release and after a stop that passes. That run also reviewed the whole branch after the last unit and found a real fault that way. `playbooks/deliver-units.md` now asks for that review as its fifth step, before the report.

Open after these runs:

- `scripts/record-video.mjs` in this package now has the same order as the e-forms script: the plan runs once with no recording, and a caption is drawn when the view has settled. It was recorded again against the test page. It has no login step of its own.
- `scripts/verify-app.mjs` is the engine broken out of the e-forms script on 2026-12-01: start, doctor, record, and stop, with the project's own parts in `.agent-os/verify/app.json` and a login module. It ran against a small test app with a login: a second start was refused, a plan with a wrong text stopped before any video, and the video started logged in. The first video still showed the test app's badge, because the rule that hides it was added before the page had a root element. That is fixed and a frame of the second video shows it gone. The e-forms copy has the same fault. No real project uses the engine yet.
- The development server's own badge still shows in a corner of the e-forms video.
- No persona in the local e-forms tenant is a superadmin, so a superadmin page cannot be recorded yet.

## State

`built` means the part has run a real task. `written` means the file exists and has not run one yet. `planned` means there is no file.

| Part | State |
|---|---|
| Entry `skills/work/SKILL.md` | built |
| Hook `scripts/gate.mjs`: no edit before the run has begun, no stop without a current report | built in Claude Code and in Codex. Three runs tried to end with no report, were refused, and then built a current report |
| `worker.md` for subagents | built. Six runs started a subagent that read it first |
| Writing contract and `scripts/lint-contract.mjs` | built |
| 24 principles | written. One run named two of them in its reply |
| Playbooks `investigation` and `feature` | built |
| 21 more playbooks, with `initiative`, `tend-pipeline`, `land`, and `guide` among them | written, see `skills/work/playbooks/README.md` |
| `scripts/evidence-report.mjs` | built. Ran on this package and on eForms |
| `scripts/check-guide.mjs` with the forms in `skills/work/guides/formats.json`: five guide types, five readers, thirteen forms | written. Its tests pass. One guide was written with it as a trial, on embedding a form in eForms, from the code and with no step run. The reviewer found eight faults of fact in a guide that held the form, so the playbook now asks for each step marked run or read, and for examples that are copied or run |
| Tools `how`, `why`, `create-verify-skill` | built |
| 23 more tools from pstack and cursor-team-kit | written |
| Tools from agent-os: `plan`, `shape`, `design-sketch`, `proportional-testing`, `check`, `plain-voice`, `record-lesson` | written |
| Tools `formal-verification`, `maintain-formal-verification`, `language-rules`, `technical-writing`, `personal-mode` | written |
| Codex support: `scripts/install-codex.mjs`, the same hook, `skills/work/agents/openai.yaml` | built. Three runs in Codex, the last one with no fault |
| `.codex-plugin/plugin.json` and `experimental/.agents/plugins/marketplace.json` for a Codex marketplace install | written. Installed once, and Codex lists the plugin as enabled. No run has gone through it |

## What the test runs showed

Twelve headless runs were made. Six ran against this repository. The rest ran against a scratch repository with one small script, three in Claude Code and three in Codex.

- Without the hook, three runs skipped the playbook, the baseline, and the subagent, although the entry told them to. Text was not enough.
- With the hook, each run read the playbook, saved a baseline, began the run, and handed the code to a subagent that read `worker.md` first.
- Three Claude Code runs tried to end with a final reply and no report. The hook refused each stop. Each run then built a report, and `--check` passed on it.
- No run used the host's task list in eight tries. A refusal at the subagent's first edit did not help, because the subagent just tried again. The begin command now refuses once until the list exists. The next run made the list with one item per playbook step.
- In Codex the first run showed three faults. The hook was not called for shell commands, because Codex reports them under the tool name `Bash`. A refusal sent as exit code 2 did not stop a subagent's patch. A begin command with its path in a shell variable was not recognized. All three are fixed. The last Codex run saved a baseline, began the run, had a worker subagent make the change and a second subagent review it, and built a report that passed `--check`.
- Two runs saved their after-captures under another folder name than `treatment/`. One did not open the report in a browser.

Still unproven or open:

- Every playbook except `investigation` and `feature`, and every tool except the ones the state table marks built, has not run a task.
- Codex sends no hook call for its plan tool, so the hook cannot require a task list there.
- `.codex-plugin/plugin.json` is written for an install through a Codex marketplace. `codex plugin marketplace add <checkout>\experimental` and `codex plugin add agent-os-beta@agent-os-beta-local` installed it for the whole account on 2026-12-01. Codex runs a copy, so the second command is run again after the beta changes. No run has gone through that install, and its hooks have not been trusted yet. The path that has carried runs is `scripts/install-codex.mjs`.
- The Codex runs used `--dangerously-bypass-hook-trust` in a scratch repository. In a real project the user trusts the hooks in `/hooks`.
- A file changed by a shell command before the run begins is noticed at the next shell call, not before it.

## Hooks

`hooks/hooks.json` registers one script for three events. It acts only in a session where the user started a run with the beta's command.

- A prompt that starts with the command opens a run.
- Until `gate.mjs begin --journey <name> --stage <playbook> --run <short-name>` has run, every edit outside `.agent-os/evidence/` is refused. In Claude Code the command is refused until a task list call was seen. The same command opens each later stage.
- The run's state is `.agent-os/evidence/<run>/run.json` in the main checkout. A new session sees the open runs and joins one with `gate.mjs resume --run <short-name>`.
- A baseline is asked for at the stages `bug-fix`, `perf-issue`, `hillclimb`, `refactoring`, and `visual-parity` only.
- A run that changed files cannot end a turn without a report built from the code as it is. While `deliver-units` has units left, it needs a current run log in place of the report. After two refusals the turn ends with a message to the user.
- A change is an edit tool call or a difference in the git working tree of any worktree of the repository since the run opened.
- Plans under `intents/`, the policy files `CLAUDE.md` and `AGENTS.md`, and files outside the repository need a begun run and no report.
- When a run ends, one line goes to `~/.agent-os/runs.jsonl`: the journey, the stages, the package files the run opened, and each subagent's role and model. A run that opens after five such lines is told that a review is due. `gate.mjs review` starts the count again.

## Try it in Claude Code

Start Claude Code with the plugin loaded from this folder:

```
claude --plugin-dir C:\NextJs\agent-os\experimental\agent-os-beta
```

Then give it a goal:

```
/agent-os-beta:work how does the Stop hook decide to block a turn? don't change any code.
```

## Try it in Codex

Install the beta into one project. This copies the entry to `.agents/skills/work` and adds the hook to `.codex/hooks.json` in that project. It changes nothing in your Codex configuration.

```
node C:\NextJs\agent-os\experimental\agent-os-beta\scripts\install-codex.mjs <project>
```

Open Codex in the project, run `/hooks`, and trust the three hooks. Then give it a goal:

```
$work add a --shout flag to greet.mjs
```

Run the install command again after the beta changes. Add `--remove` to take it out.

To try the beta in another repository, read `trial-policy.md` first.

## Check the files

```
node experimental/agent-os-beta/scripts/lint-contract.mjs
node --test experimental/agent-os-beta/scripts/evidence-report.test.mjs experimental/agent-os-beta/scripts/gate.test.mjs experimental/agent-os-beta/scripts/gate-worktree.test.mjs experimental/agent-os-beta/scripts/check-guide.test.mjs experimental/agent-os-beta/scripts/verify-app.test.mjs experimental/agent-os-beta/scripts/record-video.test.mjs
```

## Evidence reports

A run that changes code ends in `.agent-os/evidence/<short-name>/summary.md` in the project's main checkout, also when the work was done in another worktree. The folder ignores itself in git, so screenshots are never committed. `summary.md` is the report and the body of the pull request. `--html` builds `report.html` beside it, a page with the artifacts, the video, and the diff.

```
node experimental/agent-os-beta/scripts/evidence-report.mjs <run>
node experimental/agent-os-beta/scripts/evidence-report.mjs <run> --html
node experimental/agent-os-beta/scripts/evidence-report.mjs <run> --check
```

The script refuses to build when a verdict has no artifact behind it. `--check` fails when the code changed after the report was built.

## Layout

```
.claude-plugin/plugin.json
skills/work/SKILL.md          the entry, the only skill the host sees
skills/work/worker.md         rules every subagent reads first
skills/work/writing-contract.md
skills/work/playbooks/        one file per playbook
skills/work/tools/            one file per tool
skills/work/principles/       one file per principle
scripts/lint-contract.mjs
scripts/gate.mjs               the hook
scripts/evidence-report.mjs    builds summary.md, the report
scripts/run-folder.mjs         where a run keeps its files, and which worktree a path is in
scripts/install-codex.mjs      installs the beta for Codex in one project
hooks/hooks.json
.codex-plugin/plugin.json
trial-policy.md
NOTICE.md, licenses/
```

To rename the command, change `name` in `skills/work/SKILL.md`, the folder name `skills/work`, and the two paths in `scripts/lint-contract.mjs` and this file.
