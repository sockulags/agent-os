# Agent OS beta

An experiment in a different way of working. You type one command and a goal. The command picks a journey and the stage your goal starts at. Each stage is a playbook that runs the tools its steps name, and the run ends in evidence you can judge without reading code.

The package was rebuilt around journeys on 2026-12-01 and is in a test period in the e-forms repository. The plan, the decisions, and the fault list behind the rebuild are in the git history of this folder.

This folder is not part of the published package. `npm` ships `cli/`, `plugins/`, and `policy.md` only, and the repository validator checks the two plugins under `plugins/`. Files here follow `skills/work/writing-contract.md`, not `.agents/skills/writing-skills/SKILL.md`.

## State

`built` means the part has run a real task. `written` means the file exists and has not run one yet.

| Part | State |
|---|---|
| Entry `skills/work/SKILL.md` | built |
| Hook `scripts/gate.mjs` with `scripts/run-folder.mjs` | built in Claude Code and in Codex |
| `worker.md`, `roles.md`, and the files under `workers/` | built |
| Writing contract and `scripts/lint-contract.mjs` | built |
| Playbooks `investigation`, `feature`, `initiative`, `deliver-units`, `guide`, and `evidence-and-pr` | built |
| The other playbooks | written, see `skills/work/playbooks/README.md` |
| Principles | written. A run that changes code answers the test of each principle its playbooks and opened tools name, in `evidence.json`. No run has done it yet |
| `scripts/evidence-report.mjs` | built. Ran on this package and on e-forms |
| `scripts/check-guide.mjs` with the forms in `skills/work/guides/formats.json` | built. One guide on embedding a form in e-forms was written with it |
| `tools/record-video.md` with the `agent-video` command | written. The command recorded a test app with a login. No run has recorded a real project with it |
| The ten commands in `skills/work/commands.md` | built. Each read its tool file by path in a run |
| The tools those commands and the built playbooks name | built |
| The other tools | written |
| Codex support: `.codex-plugin/plugin.json`, `experimental/.agents/plugins/marketplace.json`, `scripts/install-codex.mjs`, `skills/work/agents/openai.yaml` | built. The marketplace install is the one in use |

## What the runs showed

- Without the hook, runs skipped the playbook, the baseline, and the subagent, although the entry told them to. Text was not enough.
- With the hook, a run reads the playbook, begins each stage, hands the code to a subagent that reads `worker.md` first, and cannot end a turn without a current report.
- The first real run delivered an e-forms epic in four units and one pull request. It showed that a count of refused stops must start again after a stop that passes, and that a review of the whole branch after the last unit finds faults the unit reviews miss.
- Sessions that ran side by side in e-forms showed three faults. A run counted the changes of every worktree of the repository. A gate command from one session reached another session's run. A run in a linked worktree kept its evidence in that worktree. All three are fixed. A run now counts only the worktrees it touched, a gate command reaches the session that sent it, and every run keeps its files in the main checkout.
- Nobody read `report.html`. `summary.md` is now the report, and the page is built only with `--html`.
- The video scripts of this package grew into a recorder of their own. `agent-video` replaced them on 2026-12-02. It adds a pointer, checks that stop the recording, a frame per step to review, and a GIF. The report reads its `run.json`.

## Open

- That a file was opened does not show that its steps were followed. The hook checks the first and cannot check the second. For a principle the report now asks for the answer to its test and what shows it, and the reviewer judges the answer. A wrong answer that the reviewer misses still passes. In Claude Code an entry also needs the principle file opened, which stops an entry written from the name alone and shows nothing about whether the principle steered the work.
- The transcript rules for the reviewer, cleaning tools, and background subagents hold in Claude Code. The scan reads a Codex transcript for the log and the principles, and these three rules stay off there. The report's deslop receipt applies in both hosts.
- A stage request can wait for a hook. The gate writes a stage receipt to the run file only when a hook applies the request. The receipt command checks that stage before editing.
- Codex sends no hook call for its plan tool, so the hook cannot require a task list there.
- One hook call takes about 350 ms on Windows. The time is the start of the launcher and of Node, not the script.
- A worktree made with its path in a variable, with `~`, after a `cd` on the same line, or with global git flags is not seen as the run's own until the run touches it.
- A change that someone else makes in the folder the session stands in makes the report stale.
- Parallel readers started by one run share one temporary folder unless the brief gives each its own.
- A reply can drift to English after the hook's English messages, although the user writes another language.
- A write to the session's own temporary folder is refused before the run has begun.
- No persona in the local e-forms tenant is a superadmin, so a superadmin page cannot be recorded.
- `agent-video` is installed apart from this package, from `https://github.com/sockulags/video`. Its messages and its voices are Swedish.
- The verify files on the e-forms branch `chore/verify-engine` call the removed `scripts/verify-app.mjs`. They need a `video.yaml` and a login module in the new form.

## Hooks

`hooks/hooks.json` registers one script for three events. It acts only in a session where the user started a run with the beta's command.

- A prompt that starts with the command opens a run. A prompt that holds the command later in its text is told that the beta did not start.
- Every later message inside a begun run is reminded that a correction goes through `tools/record-lesson.md` into the repository's policy file, not into private memory.
- Until `gate.mjs begin --journey <name> --stage <playbook> --run <short-name>` has run, every edit outside `.agent-os/evidence/` is refused. In Claude Code the command is refused until a task list call was seen. The same command opens each later stage.
- The run's state is `.agent-os/evidence/<run>/run.json` in the main checkout, also when the session works in a linked worktree. A new session sees the open runs and joins one with `gate.mjs resume --run <short-name>`.
- In Claude Code, an `Agent` or `Task` call inside a run that names no model is refused. When `skills/work/roles.md` gives the role a model, the refusal names it. A fork is let through, because it runs on the session's model, and so is every call after the end command closed the run.
- A baseline is asked for at the stages `bug-fix`, `perf-issue`, `hillclimb`, `refactoring`, and `visual-parity` only.
- A run that changed files cannot end a turn without a report built from the code as it is. While `deliver-units` has units left, it needs a run log newer than the last commit in place of the report. After two refusals in a row the turn ends with a message to the user.
- A report needs an entry under `principles` in `evidence.json` for each principle that a step of a playbook the run used names. The playbooks are those of the stages in `run.json`, and the ones the transcript scan saw the run open, which the hook adds to the `playbooks` list in `run.json` at each stop. A unit of `deliver-units` runs playbooks the stages do not list. In Codex the stages are the floor. `scripts/evidence-report.mjs` refuses to build without the entries, and a stop with a report that lacks one is refused too. The stop reads the entries the way the build does, so an entry with no answer is refused. A report is not current once `evidence.json` changed after it was built, so an answer reaches the report before the stop passes. A run whose `run.json` has no `playbooks` list opened before this rule and is not asked.
- A principle that a tool or a role file names is asked for when the run opened that file. The scan reads the tool calls made after the run opened, and in Claude Code the subagents' transcripts as well, so a builder's read of `workers/builder.md` counts. In Codex it reads the calls in the session's own transcript. A shell line that names the file, and an edit to it, count as opening it too, because the scan matches the bare path. A path counts only when the package has the file. A subagent's brief, a tool's output, and a message that name the file do not count. The lint fails on a reference to a principle that has no file, and the report never asks for one. The hook adds each such file to the `tools` list in `run.json`, and the report names the file in its error and in the summary's `Named in` column. Every run that changes code opens `tools/no-comments.md`, which names `redesign-from-the-requirement`. A run whose `run.json` has no `tools` list opened before this rule and is not asked for what tools name.
- In Claude Code an entry under `principles` counts only when the run opened that principle's file, also for an entry with `none`. The hook keeps the principles each scan saw opened in the `principlesOpened` list in `run.json`, so an open in an earlier session of the run still counts, and a subagent's open counts. The end command and the stop are refused and name the files to read, and a refused stop is counted under `principles-unopened`. An end command the hook could not read from the shell line is judged with no transcript, as the shell judged it, so it is taken and the stop that follows asks for the opens. Every stop of a run keeps what it saw opened, also one that ends no run. The build does not check this, since it reads no transcript. The rule stays off in Codex, where most principles are read by subagents the scan does not follow, and for a transcript the hook cannot read. A run whose `run.json` has no `principlesOpened` list opened before this rule and is not asked. In 22 runs before the rule, builders got 80 briefs and 2 named a principle, and three runs entered four to ten principles after opening none or one.
- In Claude Code a builder is started only with a brief that names a principle file the package has, by path. A builder reads its role file and what its brief names, and no playbook, so the step's principles reach it only through the brief. The hook cannot tell which step a brief serves. It refuses a builder's brief that names none and lists the principles the open stage's playbook names. A brief that names one principle passes, also when the step names more. A fork and the other roles are not asked, and a Codex `spawn_agent` call is not checked.
- A run that changed no files answers its principles too. Its `evidence.json` may hold only `principles`, and no report is built. The end command is refused until each principle has a valid entry, and the end command run from a shell names the file. A stop that ends such a run reads the transcript again, and a playbook the end command did not see can still refuse it under `principles-unanswered`. The refused end command is a refused tool call, not a stop, and is not counted.
- A turn may end while a background subagent or a background shell command is still working.
- A change is an edit tool call, or a difference in the committed or uncommitted files of a worktree the run touched. A run touches the folder the session stands in, a path it edits, a path a shell line names, and a worktree it adds. A worktree the run adds has changed when it holds an uncommitted change, or a commit whose committer time is in the second the run opened or later.
- Plans under `intents/` and `.agent-os/work/`, the policy files `CLAUDE.md` and `AGENTS.md`, and files outside the repository need a begun run and no report. A commit that touches only these and the evidence folder is no change.
- When a run ends, one line goes to `~/.agent-os/runs.jsonl`: the journey, the stages, the package files the run opened, and each subagent's role and model. A Codex subagent's brief is encrypted, so its role is its agent type unless the call names a role file, and its model is the one the call names. A run that ends again, also in a later session, keeps what its earlier line holds: the files every session opened, each session's subagents counted once, and the highest refusal counts. Subagents that a run recorded before this rule count as one earlier session, so a run that the same session finishes again lists them twice. A run that opens after five such lines is told that a review is due. `gate.mjs review` starts the count again.
- The line counts the refused stops in `stopRefusals`, as it always has. `stopRefusalCodes` counts them again by why the stop was refused: `run-log-stale` for a run log older than the last commit, `no-report` for no current report, `no-reviewer` for no reviewer subagent, `not-tidied` for a cleaning tool the run never opened, `principles-unanswered` for an `evidence.json` that does not answer a principle the run's playbooks or opened tools name, and `principles-unopened` for an entry whose principle file the run never opened. `run.json` keeps the same counts while the run is open. Refusals from before the codes existed are in `stopRefusals` only, so on an older run the codes add up to less.
- A run whose session went away stays open. `node <plugin>/scripts/gate.mjs close --run <short-name>` closes it from any shell in the project and writes its line. With no transcript, the line keeps the files and subagents that `run.json` and the run's earlier line hold. A line with `closedBy: "close"` came from this command. Its `endedAt` keeps the time a stop last ended the run, or the close time when no stop did, and `closedAt` is the close time. A line with `scope: "not scanned"` belongs to a run that no transcript scan ever saw, so its empty lists say nothing about what it opened.
- `close` refuses a run that does not exist, a run that is already closed, and a paused run. It refuses a run that a session still holds: a state file of the same project and run, not ended with the end command, whose session made a hook call within the last hour. Every hook call marks the time on the session's state file, a subagent's call as well. A single shell command that runs longer than an hour leaves the session silent that long. The session that types the command ends its own run with the end command. Add `--force` when the session that holds the run is gone.
- A run that `close` closed stays closed. A stop of a session still on it passes, counts no refusal, and leaves the line as `close` wrote it. Beginning or resuming the run opens it again.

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

Install the beta for the whole account from this checkout:

```
codex plugin marketplace add C:\NextJs\agent-os\experimental
codex plugin add agent-os-beta@agent-os-beta-local
```

Codex runs a copy. After the beta changes, remove the plugin and add it again:

```
codex plugin remove agent-os-beta@agent-os-beta-local
codex plugin add agent-os-beta@agent-os-beta-local
```

Open Codex in a project, run `/hooks`, and trust the three hooks. Start with `$work` or the beta skill mention.

```
$work add a --shout flag to greet.mjs
```

After `gate.mjs begin`, run `gate.mjs receipt --run <short-name> --stage <playbook>` through the same Codex chat. A pending stage request means the hook has yet to confirm it. If the receipt stays missing, inspect the loaded hooks in `/hooks` and check their trust. An enabled plugin can supply hooks from its own bundle.

`scripts/install-codex.mjs <project>` installs the beta into one project in place of the whole account. Add `--remove` to take it out.

To try the beta in another repository, read `trial-policy.md` first.

## Check the files

```
node experimental/agent-os-beta/scripts/lint-contract.mjs
node --test experimental/agent-os-beta/scripts/evidence-report.test.mjs experimental/agent-os-beta/scripts/gate.test.mjs experimental/agent-os-beta/scripts/gate-worktree.test.mjs experimental/agent-os-beta/scripts/check-guide.test.mjs
```

## Evidence reports

A run that changes code ends in `.agent-os/evidence/<short-name>/summary.md` in the project's main checkout, also when the work was done in another worktree. The folder ignores itself in git, so screenshots are never committed. `summary.md` is the report and the body of the pull request. `--html` builds `report.html` beside it, a page with the artifacts, the video, and the diff.

```
node experimental/agent-os-beta/scripts/evidence-report.mjs <run>
node experimental/agent-os-beta/scripts/evidence-report.mjs <run> --html
node experimental/agent-os-beta/scripts/evidence-report.mjs <run> --check
```

The script refuses to build when a verdict has no artifact behind it, when a principle the run's playbooks or opened tools name has no entry under `principles`, and when `evidence.json` has no `video`: the video of every UI change, or `{ "none": "<why>" }` for a change with no UI. `--check` fails when the code or `evidence.json` changed after the report was built.

## Layout

```
.claude-plugin/plugin.json
.codex-plugin/plugin.json
hooks/hooks.json
skills/work/SKILL.md          the entry, the only skill the host sees
skills/work/commands.md       the ten commands that run one tool with no run
skills/work/roles.md          the roles a run hands work to, and the model for each
skills/work/worker.md         rules every subagent reads first
skills/work/workers/          one file per role
skills/work/writing-contract.md
skills/work/playbooks/        one file per playbook
skills/work/tools/            one file per tool
skills/work/principles/       one file per principle
skills/work/guides/           the forms a guide must hold
scripts/gate.mjs              the hook
scripts/run-folder.mjs        where a run keeps its files, and which worktree a path is in
scripts/evidence-report.mjs   builds summary.md, the report
scripts/check-guide.mjs       checks a guide against its form
scripts/decision-log.mjs      keeps the decisions of a run
scripts/lint-contract.mjs     checks the writing contract
scripts/install-codex.mjs     installs the beta for Codex in one project
policy.md                     the global policy for the test period
trial-policy.md               how to switch to the beta and back
NOTICE.md, licenses/
```

To rename the command, change `name` in `skills/work/SKILL.md`, the folder name `skills/work`, and the two paths in `scripts/lint-contract.mjs` and this file.
