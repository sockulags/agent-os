# Agent OS beta

An experiment in a different way of working. You type one command and a goal. The command picks a playbook, the playbook runs the tools its steps name, and the run ends in evidence you can judge without reading code.

This folder is not part of the published package. `npm` ships `cli/`, `plugins/`, and `policy.md` only, and the repository validator checks the two plugins under `plugins/`. Files here follow `skills/work/writing-contract.md`, not `.agents/skills/writing-skills/SKILL.md`.

## State

`built` means the part has run a real task. `written` means the file exists and has not run one yet. `planned` means there is no file.

| Part | State |
|---|---|
| Entry `skills/work/SKILL.md` | built |
| Hook `scripts/gate.mjs`: no edit before the run has begun, no stop without a current report | built. One run tried to end with no report, was refused, and then built a current report |
| `worker.md` for subagents | built. Three runs started a subagent that read it first |
| Writing contract and `scripts/lint-contract.mjs` | built |
| 24 principles | written. One run named two of them in its reply |
| Playbooks `investigation` and `feature` | built |
| 19 more playbooks, with `initiative`, `tend-pipeline`, and `land` among them | written, see `skills/work/playbooks/README.md` |
| `scripts/evidence-report.mjs` | built. Ran on this package and on eForms |
| Tools `how`, `why`, `create-verify-skill` | built |
| 23 more tools from pstack and cursor-team-kit | written |
| Tools from agent-os: `plan`, `shape`, `design-sketch`, `proportional-testing`, `quality-ratchet`, `check`, `plain-voice`, `record-lesson` | written |
| Tools `formal-verification`, `maintain-formal-verification`, `language-rules`, `technical-writing`, `personal-mode` | written |
| Codex support | planned |

## What the test runs showed

Seven headless runs were made. Six ran against this repository and the seventh against a scratch repository.

- Without the hook, three runs skipped the playbook, the baseline, and the subagent, although the entry told them to. Text was not enough.
- With the hook, the run read the playbook, began the run, handed the code to a subagent that read `worker.md` first, and reviewed the diff.
- No run has used the host's task list, in seven tries. That rule is still only text.
- The sixth run ended without an evidence report. The stop rule in the hook was written after it.
- The seventh run added a flag to a small script. Its first turn ended while its subagent was still working. No file had changed yet, so the hook let that stop through. After the subagent returned, the run checked the change and tried to end with a final reply and no report. The hook refused that stop. The run then built a report with four claims, and `--check` passed on it. The next stop was let through.
- That run saved its after-captures under `final/`, where `tools/verify-claim.md` says `treatment/`, and it did not open the report in a browser.
- The hook counts a change only when it is made with the host's edit tools. A file changed by a shell command is not refused before the run begins and does not count as a change at the stop. This gap is known and open.
- Only `intents/` is free of the report rule. A begun run that writes another file that is not code, such as a policy line from `tools/record-lesson.md`, is still asked for a report at the stop.

## Hooks

`hooks/hooks.json` registers one script for three events. It acts only in a session where the user started a run with the beta's command.

- A prompt that starts with the command opens a run.
- Until `gate.mjs begin --playbook <name> --baseline <path | none:<reason>>` has run, every edit outside `.agent-os/evidence/` is refused.
- A run that changed files cannot end without a report built from the code as it is. After two refusals it ends with a message to the user.
- Planning files under `intents/` need a begun run and no report.

## Try it

Start Claude Code with the plugin loaded from this folder:

```
claude --plugin-dir C:\NextJs\agent-os\experimental\agent-os-beta
```

Then give it a goal:

```
/agent-os-beta:work how does the Stop hook decide to block a turn? don't change any code.
```

To try it in another repository, read `trial-policy.md` first.

## Check the files

```
node experimental/agent-os-beta/scripts/lint-contract.mjs
node --test experimental/agent-os-beta/scripts/evidence-report.test.mjs experimental/agent-os-beta/scripts/gate.test.mjs
```

## Evidence reports

A run that changes code ends in `.agent-os/evidence/<short-name>/report.html` in the project. The folder ignores itself in git, so screenshots are never committed. `summary.md` beside it is the text version for a pull request.

```
node experimental/agent-os-beta/scripts/evidence-report.mjs <evidence-folder>
node experimental/agent-os-beta/scripts/evidence-report.mjs <evidence-folder> --check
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
trial-policy.md
NOTICE.md, licenses/
```

To rename the command, change `name` in `skills/work/SKILL.md`, the folder name `skills/work`, and the two paths in `scripts/lint-contract.mjs` and this file.
