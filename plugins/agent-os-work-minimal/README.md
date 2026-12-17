# Agent OS Work Minimal

Work Minimal is the local development track for the next workflow. Give it a goal, important
constraints and any decisive check. The [ten sentences](evals/ten.txt) stay at the start of
[work-minimal](skills/work-minimal/SKILL.md). The host can select short categories as the
task changes. The main skill keeps the rules for scope, proof and required review even if the
host misses a category.

## Try it alongside Work

From a trusted Agent OS checkout with Node.js 18.18 or newer, copy the skills into your own
Claude Code and Codex skill folders. Choose `codex`, `claude` or `both`.

```sh
node plugins/agent-os-work-minimal/scripts/install.mjs both
```

Start a fresh session. Repeat the command to refresh the copies after a checkout change.
The helper stops on local edits or conflicting names. To remove the local copies, run the following.

```sh
node plugins/agent-os-work-minimal/scripts/install.mjs both --remove
```

This helper updates or removes only unmodified copies that it installed. It leaves existing Work skills, hooks, global
policy and unrelated commands alone. The local manifest version `0.0.0` is a development
marker. The installer, marketplaces and npm package still ship only Work.

## Start a task

| Codex | Claude Code | When to use it |
| --- | --- | --- |
| `$work-minimal` | `/work-minimal` | Request an answer, plan or verified change |
| `$check-minimal` | `/check-minimal` | Independently review an exact change, read-only |
| `$create-verify-skill-minimal` | `/create-verify-skill-minimal` | Write or repair a tested project guide |

```text
$work-minimal Let editors filter categories by name. Keep the active selection and check keyboard use.
```

The [automatic categories and trigger cases](docs/skills.md) cover code quality, verification,
review, clarification, planning, UX, contracts, debugging, performance, writing, resumption,
delivery, recurring mistakes and formal verification. Each description targets an active Work
Minimal task. The host decides which skills to load. Finish any existing Work run before trying
Minimal. Its commands do not start a Work run.

## Verification and review

Use the project's instructions and `.agent-os/verify/verify.md`. If a guide is missing, request
setup first. The [setup command](skills/create-verify-skill-minimal/SKILL.md) replays the
guide from a clean start and marks unproven steps. The [independent reviewer](skills/check-minimal/SKILL.md)
tries a realistic counterexample and checks the actual result against the request.

Use the [local recorder](skills/work-minimal/evidence.md) when project proof lacks a reliable
connection to the code under test. It checks files, exit codes and version identity. A reviewer
must still assess the meaning of the output. Minimal has no always-on hooks, automatic cleanup
or enforced stop gate. Keep required protections in the project and CI.

## Refine it

Run `npm run test:work-minimal` and `npm run validate` from the repository root.
For a blind comparison, use [the forward cases](evals/forward.md) in fresh projects. Record
independent test results separately from reviewer approval. Earlier Django comparisons used
inline categories. Automatic selection needs its own evaluation.
