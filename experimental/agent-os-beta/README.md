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
| Playbooks | See `skills/work/playbooks/README.md` for the history of real use. The status describes earlier runs and does not certify the revised instructions. |
| Principles | Record a decision they changed or an exception. The revised workflow still needs a real project trial. |
| `scripts/evidence-report.mjs` | built. Ran on this package and on e-forms |
| `scripts/check-guide.mjs` with the forms in `skills/work/guides/formats.json` | built. One guide on embedding a form in e-forms was written with it |
| `tools/record-video.md` with the `agent-video` command | written. The command recorded a test app with a login. No run has recorded a real project with it |
| The ten commands in `skills/work/commands.md` | built. Each read its tool file by path in a run |
| The tools those commands and the built playbooks name | built |
| The other tools | written |
| Codex support: `.codex-plugin/plugin.json`, `experimental/.agents/plugins/marketplace.json`, `scripts/install-codex.mjs`, `skills/work/agents/openai.yaml` | built. The marketplace install is the one in use |

## What the runs showed

- Without the hook, runs skipped the playbook, the baseline, and the subagent, although the entry told them to. Text was not enough.
- Earlier runs used mandatory delegation. The revised entry lets the coordinator implement a bounded edit and reserves independent review for consequential changes.
- The first real run delivered an e-forms epic in four units and one pull request. It showed that a count of refused stops must start again after a stop that passes, and that a review of the whole branch after the last unit finds faults the unit reviews miss.
- Parallel sessions use distinct host identities and reserve their own Git worktrees. See the session rules below.
- Nobody read `report.html`. `summary.md` is now the report, and the page is built only with `--html`.
- The video scripts of this package grew into a recorder of their own. `agent-video` replaced them on 2026-12-02. It adds a pointer, checks that stop the recording, a frame per step to review, and a GIF. The report reads its `run.json`.

## Open

- A file open proves neither comprehension nor correctness. Review the observation behind the claim. An independent review entry records what the agent reported. It cannot certify who reviewed the change.
- The transcript rules for the reviewer, cleaning tools, and background subagents hold in Claude Code. The scan reads a Codex transcript for the log and the principles, and these three rules stay off there. The report's deslop receipt applies in both hosts.
- A stage request can wait for a hook. The gate writes a stage receipt to the run file only when a hook applies the request. The receipt command checks that stage before editing.
- Codex sends no hook call for its plan tool, so the hook cannot require a task list there.
- One hook call takes about 350 ms on Windows. The time is the start of the launcher and of Node, not the script.
- A worktree made with its path in a variable, with `~`, after a `cd` on the same line, or with global git flags is not seen as the run's own until the run touches it.
- A change made outside the hooks in a tracked worktree can make the report stale.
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
- Start with `gate.mjs begin --journey <name> --stage <playbook> --run <short-name> --check "saved value survives restart"`. Replace the example with the observable outcome. Subsequent stages inherit it. The hook guards edits until registration. A baseline is still required where applicable.
- During a begun run, send a separate message such as `New goal: remove typing lag`, `New scope: editor only` or `New check: typing stays responsive. Reason: scrolling works`. Swedish labels include `Nytt mål`, `Ny omfattning` and `Ny kontroll`. The hook stores the previous values and reason in `decisionHistory`. Without a separate reason it keeps the instruction. Each change increments `decisionRevision` and invalidates earlier evidence. The opening request is saved as the initial goal. Keep secrets out of these prompts.
- Send `Close without verification` or `Det laggar inte längre. Stäng utan att verifiera.` to close the active run as `NOT VERIFIED`. Only the host's `UserPromptSubmit` event records these decisions. A shell argument, a worker message or a statement that the lag is gone cannot waive verification. A close counts only as its fixed phrase sent alone, after at most a short `Yes,`, `Ok,`, `Thanks!`, `Ja,` or `Tack!`. Any reason after it could hide a further instruction, so `Close this work because it works now.` and `Close this work. Reason: done.` close nothing. When a message in a begun run holds decision words and the hook records no decision, the reminder to record a lesson also tells the agent that no decision was recorded and which forms the hook reads. The English verb form changes only the `acceptance check` or `acceptance criteria`. Change the goal or scope with the labels above. The user can also close or interrupt a paused run. A paused run takes no other decision until it is resumed.
- After the user closes the run, the session waits for a new run as it did before its first begin. Edits are refused until a begin with a new run name is applied. While the user's revision of the session's run is open and unverified, another run cannot begin or resume in that session, also while the revised run is paused.
- The hook reads a gate command only where the shell line runs it: a command that starts with `node` and the script, or the script alone, also after `env`, `sudo`, `time`, `then`, `do`, `{` or `!` and inside `bash -lc`, `pwsh -Command` or `cmd /c`, whose outer quotes are dropped as cmd drops them. The line is split into commands at `;`, `&`, `|`, parentheses and line ends outside quotes, and each command into words. A redirect keeps the command going: the word after `<` or `>` is a file name, and a file descriptor before it is no argument. A backslash or backtick at a line end continues the line, and a `#` that starts a word starts a comment that runs to the line end. The words go to the same reader as the shell command's arguments, so its options come from that command only. A heredoc body, which ends only at its delimiter alone on a line, a here-string body, an `echo` and a commit message that name the command are text. A line that holds a form the hook does not model gives no gate command at all: a here-string `<<<`, a PowerShell block comment `<#`, a heredoc delimiter it cannot read, a separator or quote escaped outside quotes, ANSI-C quoting `$'...'`, `&>`, `>|`, a function body, a `{ }` block over several lines such as a PowerShell scriptblock, a cmd `^` escape, or a node flag such as `--check`, `--eval` or `--test` that keeps node from running the script. A real gate command on such a line is still registered by the shell command, which writes it as pending, and the next hook call applies it. The shell command reads its own arguments whole. In a double-quoted value the hook reads `\"` and PowerShell's `` `" `` as a quote and keeps every other backslash. A quote after a backslash that ends a word and has no other double quote after it closes the value, so `"C:\a\"` is a folder.
- A run that stays open at a stop because its outcome is not VERIFIED says so in a message. A run that changed nothing and records no claims ends with the outcome `NO CHANGE`.
- The run's state is `.agent-os/evidence/<run>/run.json` in the main checkout, also when the session works in a linked worktree. A new session sees the open runs and joins one with `gate.mjs resume --run <short-name>`.
- In Claude Code, an `Agent` or `Task` call inside a run that names no model is refused. When `skills/work/roles.md` gives the role a model, the refusal names it. A fork is let through, because it runs on the session's model, and so is every call after the end command closed the run.
- A baseline is asked for at the stages `bug-fix`, `perf-issue`, `hillclimb`, `refactoring`, and `visual-parity` only.
- A run that changed files cannot end a turn without a report built from the code as it is. While `deliver-units` has units left, it needs a run log newer than the last commit in place of the report. After two refusals in a row the turn ends with a message to the user.
- With a stored check, capture the code before review with `node <plugin>/scripts/evidence-report.mjs <run> --candidate`. Save that ID with the [review](skills/work/tools/evidence-report.md) in `evidence.json`. Local reversible edits with direct coverage may use `self`. Use `independent` for material risks and multi-unit work. The script rejects self review for work that passed through a multi-unit stage. At a normal stop in Claude Code, a readable transcript must also show a completed reviewer call for that candidate before an independent review can pass. A launch alone cannot establish completion. Closing from another session reads only the stored report.
- The report shows each claim, the original review status and the coordinator decision. A different decision needs a reason. A missing answer means `BLOCKED`. A required correction means `CHANGES_REQUESTED`. An optional follow-up allows `APPROVED`. Both normal completion and `close` require verified claims and an approved decision on the reviewed code. A current report can still show blocked delivery. A read-only review can finish with any of the three decisions.
- The candidate ID covers the stored check, user revision, commits, working changes and new files in the selected Git worktrees. Rebuilding the report does not renew a stale review. An open run with only a free-text review needs a new review before delivery. Saved summaries remain readable. A recorded reviewer ID is a report from the coordinator. The script cannot authenticate it.
- Runs begun without `--check` retain the previous task list and principle requirements. They need answers for the principles named by the stages and the opened playbooks, tools and roles. A resumed run keeps the original rules.
- In Claude Code an entry under `principles` counts only when the run opened that principle's file, also for an entry with `none`. The hook keeps the principles each scan saw opened in the `principlesOpened` list in `run.json`, so an open in an earlier session of the run still counts, and a subagent's open counts. The end command and the stop are refused and name the files to read, and a refused stop is counted under `principles-unopened`. An end command the hook could not read from the shell line is judged with no transcript, as the shell judged it, so it is taken and the stop that follows asks for the opens. Every stop of a run keeps what it saw opened, also one that ends no run. The build does not check this, since it reads no transcript. The rule stays off in Codex, where most principles are read by subagents the scan does not follow, and for a transcript the hook cannot read. A run whose `run.json` has no `principlesOpened` list opened before this rule and is not asked. In 22 runs before the rule, builders got 80 briefs and 2 named a principle, and three runs entered four to ten principles after opening none or one.
- In Claude Code a builder is started only with a brief that names a principle file the package has, by path. A builder reads its role file and what its brief names, and no playbook, so the step's principles reach it only through the brief. The hook cannot tell which step a brief serves. It refuses a builder's brief that names none and lists the principles the open stage's playbook names. A brief that names one principle passes, also when the step names more. A fork and the other roles are not asked, and a Codex `spawn_agent` call is not checked.
- Close a read-only run with `gate.mjs end`. With a stored check, cite the source or observation directly. A separate principle report is unnecessary.
- A turn may end while a background subagent or a background shell command is still working.
- A change is an edit tool call, or a difference in the committed or uncommitted files of a worktree the run touched. The hook takes a provisional baseline in the opening checkout and tracks worktrees the run adds or may write to. It drops the opening baseline if another run claims that checkout first. A worktree the run adds has changed when it holds an uncommitted change, or a commit whose committer time is in the second the run opened or later.
- Plans under `intents/` and `.agent-os/work/`, the policy files `CLAUDE.md` and `AGENTS.md`, and files outside the repository need a begun run and no report. A commit that touches only these and the evidence folder is no change.
- When a run ends, one line goes to `~/.agent-os/runs.jsonl`: the journey, the stages, the package files the run opened, and each subagent's role and model. A Codex subagent's brief is encrypted, so its role is its agent type unless the call names a role file, and its model is the one the call names. A run that ends again, also in a later session, keeps what its earlier line holds: the files every session opened, each session's subagents counted once, and the highest refusal counts. Subagents that a run recorded before this rule count as one earlier session, so a run that the same session finishes again lists them twice. A run that opens after five such lines is told that a review is due. `gate.mjs review` starts the count again.
- The line counts the refused stops in `stopRefusals`, as it always has. `stopRefusalCodes` counts them again by why the stop was refused: `run-log-stale` for a run log older than the last commit, `no-report` for no current report, `no-reviewer` for no reviewer subagent, `not-tidied` for a cleaning tool the run never opened, `principles-unanswered` for an `evidence.json` that does not answer a principle the run's playbooks or opened tools name, and `principles-unopened` for an entry whose principle file the run never opened. `run.json` keeps the same counts while the run is open. Refusals from before the codes existed are in `stopRefusals` only, so on an older run the codes add up to less.
- A run whose session went away stays open. `node <plugin>/scripts/gate.mjs close --run <short-name>` closes it from any shell in the project and writes its line. With no transcript, the line keeps the files and subagents that `run.json` and the run's earlier line hold. A line with `closedBy: "close"` came from this command. Its `endedAt` keeps the time a stop last ended the run, or the close time when no stop did, and `closedAt` is the close time. A line with `scope: "not scanned"` belongs to a run that no transcript scan ever saw, so its empty lists say nothing about what it opened.
- `close` refuses a run that does not exist, a run that is already closed, and a paused run. It refuses a run that a session still holds: a state file of the same project and run, not ended with the end command, whose session made a hook call within the last hour. Every hook call marks the time on the session's state file, a subagent's call as well. A single shell command that runs longer than an hour leaves the session silent that long. The session that types the command ends its own run with the end command. Add `--force` when the session that holds the run is gone. This only overrides the session check. A run with a stored check, a revision or recorded edits still needs a current report.
- A run that `close` closed stays closed. A stop of a session still on it passes, counts no refusal, and leaves the line as `close` wrote it. Beginning or resuming the run opens it again. A run that `close` closed before the hook stored decisions has no stored copy, and stays closed as well.
- The stored copy of a run's decisions is found by the real path of `run.json`. A short Windows name, a link and the long name lead to the same copy.

## Try it in Claude Code

Start Claude Code with the plugin loaded from this folder:

```
claude --plugin-dir C:\NextJs\agent-os\experimental\agent-os-beta
```

Then give it a goal:

```
/agent-os-beta:work how does the Stop hook decide to block a turn? don't change any code.
```

## Sessions and parallel work

Before parallel writes, give each independent task its own Git branch and worktree outside the primary checkout, across Codex, Claude Code and Gemini Antigravity. Check existing worktrees first. Reuse only a worktree dedicated to this task. If another session uses the checkout or ownership is uncertain, create a sibling worktree before editing. Set the working directory for every command and edit to that worktree. Keep shared evidence in the main checkout under a unique run name. Read-only inspection needs no worktree.

The gate reads `CODEX_THREAD_ID` or `CLAUDE_CODE_SESSION_ID`. The Antigravity adapter maps `conversationId` to a Gemini session. Without a native shell ID, use `AGENT_OS_BETA_HOST` and `AGENT_OS_BETA_SESSION` from the opening hook for that invocation only. A missing, conflicting or unknown identity cannot enqueue a request. Old unowned requests are ignored. Start a fresh session after upgrading.

A request belongs to one host, session and prompt. A receipt must match the current request ID, session, run and stage. Check it in a separate tool call so the next hook can process a request when the shell used a variable for the script path. Reuse an existing run through explicit resume. For separate tasks choose distinct run names. All hosts can inspect the same checkout, list worktrees and add separate worktrees from it. Opening a run and reading files leave the checkout available. The gate reserves a worktree on a code edit or a shell command that may write there. It checks redirects and allows each run to write its own evidence in the main checkout. Run unknown commands from the task worktree because the hook treats them as possible writes. Shell scripts can access paths the hook cannot see. Use the actual worktree as the process working directory. Worktree reservations expire after one hour of inactivity or when the session ends.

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

The script checks the required artifacts, review record and video field. Use screenshots for static layout and record interactions when sequence matters. Explain omitted recordings in `video.none`. A current report can contain a negative or inconclusive verdict. Only call work ready when required checks and review pass. `--check` detects changes to the code or evidence file.

## Manage local evidence

Opening a beta task schedules a background Node process at most once per 24 hours per main checkout. It runs only in projects you use. It needs no model, daemon or network. A manual cleanup runs immediately and starts the interval again. A dry run changes nothing.

Run these commands from any worktree. Replace `<plugin>` with the installed beta folder. The checkout CLI at `node <agent-os>/cli/index.mjs` accepts the same arguments. The published npm package does not include the beta.

```sh
node <plugin>/scripts/cleanup.mjs storage
node <plugin>/scripts/cleanup.mjs cleanup --dry-run
node <plugin>/scripts/cleanup.mjs pin fix-personnummer
node <plugin>/scripts/cleanup.mjs unpin fix-personnummer
node <plugin>/scripts/cleanup.mjs cleanup
```

The preview shows each run, its size and the intended action. Review it before manual cleanup. Pin before the deadline. Unpinning makes the original age count again. Cleanup is permanent.

| Run | Default action after the last end or close |
|---|---|
| Open, paused, held by a session, pinned, publishing or awaiting a PR | Keep |
| No change | Delete after 7 days |
| Verified | Compact after 14 days |
| Closed with a blocked, interrupted or unverified outcome | Compact after 30 days |
| Closed history other than read-only runs | Delete after 90 days |

Compaction removes known evidence files and keeps `run.json`, `retention.json`, `summary.md` and any `decisions.tsv`. An archived report records a past result. Start a new run to verify again. The gate refuses to resume a compacted run. Deletion also removes the matching local decision copy. Closed session files become eligible after 24 hours. An ended session still listening for corrections keeps its file until the run is compacted or deleted. Darwin and the review reminder still use the separate global log at `~/.agent-os/runs.jsonl`. This policy leaves that log and team memory alone.

The gate creates `retention.json` for new runs. Storage lists older runs without this record and keeps them. Unknown files, links, damaged metadata and active references to an older baseline can also protect evidence. Keep personal files outside the evidence directory. Cleanup requires the gate's ignore rule and refuses a tracked evidence tree. The project lock serializes changes. A run being registered is skipped.

### Record delivery

The publication playbook marks the run pending before push and records the PR number when available. The merge playbook releases it after confirming the merge. Cleanup uses these local records. It never polls GitHub. For a PR opened outside this workflow, record it yourself or pin the run. A missing merge notification leaves the evidence protected.

```sh
node <plugin>/scripts/cleanup.mjs delivery fix-personnummer pending
node <plugin>/scripts/cleanup.mjs delivery fix-personnummer open 142
node <plugin>/scripts/cleanup.mjs delivery fix-personnummer merged 142
```

Use `closed 142` after confirming the PR closed without a merge. Use `local` to cancel a pending publication only after checking no PR was opened. Pin a run shared by several simultaneous PRs until all are closed.

### Change the defaults

Each key in `~/.agent-os/config.json` is optional. Set `enabled` to `false` to keep previews and prevent both automatic and manual deletion. Durations must be positive whole numbers. Keep history at least as long as verified and failed evidence. Invalid settings stop cleanup. Use `storage` to see the error.

```json
{
  "retention": {
    "enabled": true,
    "fullDays": 14,
    "failedDays": 30,
    "readOnlyDays": 7,
    "historyDays": 90,
    "cleanupIntervalHours": 24
  }
}
```

### Test retention

From the repository root, run the beta tests. With [Darwin](https://github.com/sockulags/darwin) in a sibling checkout, compare disabled and enabled cleanup in temporary Git projects. The driver starts the real gate, ages fixture metadata and runs the cleanup CLI. Each protected case must preserve every file byte for byte.

```sh
node --test experimental/agent-os-beta/scripts/*.test.mjs
node ../darwin/darwin.mjs run experimental/agent-os-beta/evals/retention/plan.json --rounds 3
```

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
scripts/gate-command.mjs      reads a gate command and the files of an edit from a tool call
scripts/agy-hook.mjs          maps Gemini Antigravity events to the gate
scripts/gate-session.mjs      binds shell requests and receipts to a host session
scripts/gate-worktree.mjs     reserves Git worktrees for parallel sessions
scripts/gate-store.mjs        reads and writes the session state, the run log and run.json
scripts/user-decisions.mjs    reads a user decision from a prompt and keeps its stored copy
scripts/run-folder.mjs        where a run keeps its files, and which worktree a path is in
scripts/evidence-report.mjs   builds summary.md, the report
scripts/review.mjs            identifies the candidate and checks the review and delivery decision
scripts/check-guide.mjs       checks a guide against its form
scripts/decision-log.mjs      keeps the decisions of a run
scripts/lint-contract.mjs     checks the writing contract
scripts/install-codex.mjs     installs the beta for Codex in one project
policy.md                     the global policy for the test period
trial-policy.md               how to switch to the beta and back
NOTICE.md, licenses/
```

To rename the command, change `name` in `skills/work/SKILL.md`, the folder name `skills/work`, and the two paths in `scripts/lint-contract.mjs` and this file.

## Optional teams

Run `node --test scripts/teams.test.mjs` here for examples of the host calls. The ordinary delegation rules in `skills/work/roles.md` still work without a team.

Import `organization` from `scripts/teams.mjs` in the trusted host. Keep one writer for each user. Give it only its own latest saved JSON snapshot. Persist `save()` after changes and context reads outside worker access. Never restore an old snapshot to undo a team edit. On first use, set `retentionDays` and `contextLimit` in the second argument. The defaults flag unused facts after 90 days and return up to 20 entries per context. Age alone never deletes a row.

1. Call `propose(definitions, evidence)` with the full roster and an outcome reference. Keep project facts out of definitions and evidence. Show the user the before and after definitions, evidence and affected teams. Let the user edit or reject the proposal. Bind approval to the reviewed proposal ID. Call `approve` only from the user's action. A rollback proposes a previous version by number. Version zero is empty.
2. Call `start` with a project, team ID, needed member IDs and the allowed peer pairs. Use a null team for a temporary group. Supply the user and project lists of allowed tools, scope labels and available models. The host enforces the returned limits and the existing role rules when launching each member. Set `blind` for every blind task. Give each worker only its own brief, context and bound peer handle. Show `log()` to the coordinator and user. The default limit is 16 messages per task. Call `close()` to discard them.
3. Save a deliberate fact with `remember`. Give its member, team, project, source, reason, key and value. A null team applies across that member's teams in the project. Only a shared preference with a null project travels between projects. List parent IDs for derived entries. Search by member, team, project, source or minimum age in days. Use `correct` and `pin` on individual IDs.
4. Call `preview(scope, ids)` with a project or a null project for shared preferences. Omit IDs for a scoped reset. Show the entries, dependencies and sessions that saw them. Cancel by discarding the preview. Resolve pins and dependencies before retrying a blocked cleanup. Apply the preview with `archive` or `merge`. Merge archives extra independent copies in the same team. Restore parents first with `restore`. Only pass true as the third argument to `apply` for `forget` after the user confirms permanent removal.

Search and context read live entries. There is no transcript importer or separate summary cache. Forget keeps a digest of the member, team, project, key and value to block exact reimports. Another team can keep the same fact. It cannot detect paraphrases. Original conversations, audit records and already delivered prompts remain. Restart flagged workers with fresh context before continuing. Keep those records out of future prompts.

## Comparing outcomes

For a change in success rate, [the benchmark checklist](skills/work/tools/benchmark-checklist.md)
pairs the same cases and rounds. Show which cases regressed or varied and which are missing.
Use the timing checks when the claim concerns speed. For a faster result at the same quality,
check both. The two early-prompt cases in the session suite start with an older commit so a new
worktree does not inherit a commit from its opening second.
