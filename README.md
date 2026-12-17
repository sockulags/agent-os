# Agent OS

[Documentation](https://sockulags.github.io/agent-os/) · [Work runtime and evidence](plugins/agent-os-work/README.md) · [Migration](plugins/agent-os-work/migration.md)

**Work is the default in 0.20.0.** Start a message with `/work` in Claude Code or `$work` in Codex.
Describe the outcome. Add why it matters and how you will recognize success if you know.
The agent reads the project, asks about unresolved decisions and chooses how to plan, deliver,
review and verify the result.

```text
/work Let support export filtered tickets. Opening the CSV in Excel should show only the rows on screen.
```

Ask for a plan and the agent stops at a plan. Ask for a change and it follows through to verification.
For a review of someone else's change, use `/check` or `$check`. The reviewer reports findings first.
Ordinary messages outside a run leave the Work hooks idle.

## Install

Use Node.js 18.18 or newer. Codex and Claude Code do not need to be installed to copy the skills.
From the root of a checkout of `main`, run the installer directly.

```bash
node cli/index.mjs install --platform both --yes
```

For npm, check the published version first. The following commands use Work once `latest` is
0.20.0 or newer. For a single host, replace `both` with `codex` or `claude`.

```bash
npm view @sockulags/agent-os version
npx @sockulags/agent-os@latest install --platform both --yes
npx @sockulags/agent-os@latest doctor
```

Start a new session. In Codex, open `/hooks` and trust the Agent OS hooks after installation
and after they change. Work registers `UserPromptSubmit`, `PreToolUse` and `Stop`. The first
opens a run when the command leads the prompt. The others guard edits and check the evidence
before the agent finishes. The host must actually run the hooks for these checks to apply.

## Prepare a project

Run `/create-verify-skill` in Claude Code or `$create-verify-skill` in Codex once for a project.
The agent exercises the real user flow and writes the tested steps to `.agent-os/verify/verify.md`.
Review and commit that file for the next person. If the project already has it, check that the
instructions still work. Video capture uses the separate [agent-video](https://github.com/sockulags/video) tool.

## Update or switch

A direct `update` keeps the installed choice. To switch from Classic to Work, use the same
host and scope as the existing install. With a checkout, replace `npx @sockulags/agent-os@latest`
in these commands with `node cli/index.mjs`.

```bash
npx @sockulags/agent-os@latest update --platform both --package work --dry-run
npx @sockulags/agent-os@latest update --platform both --package work --yes
```

The installer replaces managed skills, hooks and the managed global policy block. It preserves
unrelated entries and stops on a conflicting personal skill. Use `--no-policy` to leave global
instructions alone. Check project rules that still reference Classic skills. If the hosts use
different packages, update them separately or choose the target with `--package`.

- `--package work` installs the standalone Work plugin and its ten companion commands.
- `--package all` selects the Classic pair, Core and Dev, including quality and guard hooks.
- `--package core` selects Classic Core only, without hooks.

Use the same update command with the desired package to switch back. Finish any active run first.
If you used the local beta, [remove the trial installation](https://github.com/sockulags/agent-os/blob/main/plugins/agent-os-work/migration.md)
before switching. Keep your project verification file and run evidence.

## Native plugins

Choose one installation method per host. For native installations add `--method plugin` and install the
host CLI first. Native commands default to Work even on update, so pass `--package all` or
`--package core` explicitly to stay on Classic. Check the host plugin list and remove any remaining
alternative before starting a new session.

```bash
npx @sockulags/agent-os@latest install --platform claude --method plugin --package work
npx @sockulags/agent-os@latest install --platform codex --method plugin --package work
```

Use `/agent-os-work:work` with the Claude plugin and `$work` with Codex. The plugin is
`agent-os-work@agent-os-marketplace` in Claude Code and `agent-os-work@agent-os` in Codex.

## Work skills

| Skill | Bucket | Invocation | Purpose |
|---|---|---|---|
| `work` | workflow | manual | Take a goal through the steps it needs and show the result |
| `check` | workflow | manual | Get independent findings on a specific change |
| `create-verify-skill` | meta | manual | Record how to run and verify this project |
| `how` | workflow | manual | Trace how part of the code works today |
| `why` | workflow | manual | Find recorded reasons for a design decision |
| `teach` | workflow | manual | Learn one concept through a project example |
| `recall` | workflow | manual | Reconstruct recent decisions and open work on a topic |
| `catch-up` | workflow | manual | Summarize what changed since your last message |
| `personal-mode` | meta | manual | Save your working preferences across runs |
| `sharpen` | workflow | manual | Make a request more precise before starting |
| `reframe` | workflow | manual | Find domain terms for the problem you are describing |

## Classic skills

Choose `--package all` for these staged workflows. Dev requires Core.

Most work lives in tracker issues: `shape-work` writes each delivery unit as an issue that holds its
whole contract, even for a bug with a known fix, so every change can be traced. Only an initiative, work that several pull
requests deliver and whose product decisions someone else must agree to, keeps versioned files:
`intents/<id>/intent.md` for what is needed and why, `spec.md` for behavior, boundaries, and ground
truth, and `plan.md` for delivery units. See the
[intent file reference](https://sockulags.github.io/agent-os/reference/intents).

### agent-os-core

| Skill | Bucket | Invocation | Purpose |
|---|---|---|---|
| `capture-intent` | workflow | manual | Capture the need behind a wish as a versioned intent |
| `plan-work` | workflow | manual | Plan a mission and write it as a versioned spec |
| `explain-work` | workflow | manual | Explain or shorten work in plain language |
| `list-skills` | meta | manual | List installed skills and how to invoke them |
| `scope-guard` | discipline | automatic | Keep work inside the task; flag drift |
| `verify-before-done` | discipline | automatic | Fresh evidence before any completion claim |
| `plain-voice` | discipline | automatic | Apply plain voice to documentation, commits, and pull request text |
| `record-lesson` | discipline | automatic | Notice a correction and record the durable lesson behind it |

### agent-os-dev

| Skill | Bucket | Invocation | Purpose |
|---|---|---|---|
| `design-work` | workflow | manual | Sketch new and changed screens in the project's chosen medium, when the developer wants them |
| `shape-work` | workflow | manual | Shape work into delivery units as tracker issues, or plan.md for an initiative |
| `deliver-work` | workflow | manual | Deliver one unit, or a whole intent unit by unit, against its contract |
| `batch-work` | workflow | manual | Run isolated ready units and verify the integrated result |
| `dispatch-next` | workflow | manual | Pick or dispatch one action according to the request |
| `simplify` | workflow | manual | Review, audit, or remove unnecessary code and solution layers |
| `init-agent-os` | workflow | manual | Managed policy setup or repository defaults |
| `check-work` | workflow | automatic | Independently review a candidate and report or fix supported findings |
| `diagnose-before-fix` | discipline | automatic | Reproduce and root-cause before patching |
| `proportional-testing` | discipline | automatic | Minimum meaningful regression coverage |
| `quality-ratchet` | discipline | automatic | Decide the shape first, then compare entry and candidate evidence without score gates |

Manual skills carry `disable-model-invocation: true` (Claude) and `agents/openai.yaml` with
`policy.allow_implicit_invocation: false` (Codex). Automatic skills carry neither gate; their
descriptions define when they trigger, and they may still be explicitly named. Retired skills move to
root `deprecated/`, outside the plugin roots, so they are never distributed. The maintainer doctrine
for writing skills lives in `.agents/skills/writing-skills` and is not distributed either.

### Classic hooks

With agent-os-dev, the installer adds three hooks to the host configuration and leaves your other
hooks alone: `~/.claude/settings.json` or `<project>/.claude/settings.json` for Claude Code, and
`~/.codex/hooks.json` or `<project>/.codex/hooks.json` for Codex. Plugin installs load the same hooks
from `plugins/agent-os-dev/hooks/hooks.json` and need Node on PATH.

The guard hooks read `.agent-os/guards.json` and do nothing where it is absent. At session start
they name the intent behind the current branch and any stale spec or plan. Before an edit they
block changes to protected paths, to accepted intents and specs during delivery, and to a test
locked with `guards.mjs lock-test`, and they block a `git commit` that adds a likely secret. They
never run a command the repository declares. See the
[guard hook reference](https://sockulags.github.io/agent-os/reference/guards).

The quality-ratchet `Stop` hook keeps a delivery from ending with a missing, stale, or failed check.
`deliver-work` records the state of the worktree before its first change, and the ratchet compares
the finished change with it: files, lines, dependencies, and complexity when an analyzer is
installed. The numbers are evidence for the review, not a score. Declare the delivery ground truth
as a `required` check in `.agent-os/quality.json`; it runs only after the developer trusts the
repository's controls. After three blocks on an unchanged candidate the hook lets the turn end and
keeps delivery blocked. How to inspect or clear a blocked check is in
[Troubleshooting](https://sockulags.github.io/agent-os/guide/troubleshooting#the-quality-ratchet-stop-hook-blocks),
and the full lifecycle is in the
[quality-ratchet page](https://sockulags.github.io/agent-os/skills/quality-ratchet). There is no
uninstall command yet.

### Doctor and lint-intents

Run `npx @sockulags/agent-os@latest doctor` to check versions, policy, hooks and managed skills.
Use `--offline` to skip the npm version lookup.

`npx @sockulags/agent-os lint-intents` checks `intents/<id>/` files: frontmatter, statuses,
`built_on` revisions, unit lines, and unique ids. Stale specs and plans are warnings, or errors with
`--strict`. With `--base <ref>` it also fails when an accepted file's text changed without a higher
`rev`; `--allow-unchanged-rev` accepts a pure wording fix.

## Release routine

Keep the three plugin versions, npm, docs and changelog in sync. Run the checks in
[AGENTS.md](AGENTS.md), including a packed install. Merge the reviewed release commit into
main before creating a stable GitHub Release. Its workflow publishes to npm with OIDC.
Verify the release with `node scripts/verify-release.mjs <version>`.

## Documentation site

`docs-site/` is a [VitePress](https://vitepress.dev) site published to GitHub Pages by
`.github/workflows/docs.yml` on every push to `main` that touches `docs-site/**`.

```bash
npm --prefix docs-site install
npm --prefix docs-site run dev
```

The base path in `docs-site/.vitepress/config.mjs` is `/agent-os/` and must match the repository
name. A skill edit and its documentation page are one change: the pages under `skills/` and
`reference/` mirror the skill files and go stale first.

## Evals

- `evals/cases/` — versioned trigger and behavior cases plus `manifest.json`, which indexes at least
  2 positive and 2 negative cases per skill.
- `evals/RESULTS.md` — historical forward-test results. New results evaluate observable contracts,
  not approval ceremony or reasoning traces.
- `evals/behavior/` — runner-independent behavior cases, normalized run records, deterministic
  scorecard graders, and explicit human/model judgments.
- `evals/runners/` — thin Promptfoo and Inspect AI adapters around the Agent OS scorecard.
- `evals/runs/` — raw logs, gitignored.

## Experiments

Experimental work is kept outside the installable package until evidence supports promotion. The
first recorded Codex experiment replaces a large shared GPT-5.6 prompt with smaller
risk-calibrated core and Auto Review prompts, including exact text, eval evidence, local
installation, and rollback:

- [Codex custom instructions](https://github.com/sockulags/agent-os/blob/main/experimental/codex/custom_instructions.md)

## Global policy

`policy.md` is the Work policy. Its copy in `plugins/agent-os-work/` is checked for parity.
Classic uses `plugins/agent-os-dev/policy.md` and its checked copy in the `init-agent-os` skill.
The installer manages one marked block per global instruction file and leaves surrounding rules alone.
