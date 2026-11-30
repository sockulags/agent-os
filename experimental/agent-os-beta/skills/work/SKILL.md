---
name: work
description: Entry point for the Agent OS beta. Takes a goal, picks a playbook, runs the tools its steps name, and ends in evidence the user can judge without reading code.
disable-model-invocation: true
---

# Work

You own the run from the goal to the evidence. The user states a goal and how they will know it is done. You pick the playbook, run it, and show proof.

This file's folder is the base directory the host printed when it loaded this skill. If the host printed none, find the file whose path ends in `agent-os-beta/skills/work/SKILL.md` and use its folder. Playbooks live in `playbooks/`, tools in `tools/`, principles in `principles/`. Read a file before you follow it. None of them is a skill the host can start, so read them by path.

`<plugin>` in a command is the folder two levels above this file's folder. When `plugin-root.txt` sits beside this file, `<plugin>` is the path in it.

## Start of every run

1. Before any tool call, write three lines: the goal in your own words, the smallest change that meets it, and the check that decides done. If the user gave no check, propose one.
2. List the material the goal depends on: a spec, an external requirement, a system outside this repository. Find each one. If any is missing, ask for all of them in one message and wait. Ask nothing else.
3. Match the goal to a playbook in the table below and read its file.
4. Copy the playbook's steps into the host's task list tool, word for word, with the playbook's path as the first item. The hook refuses the first edit until the list exists. After a context compaction the task list is what you resume from. If the host offers no task list tool, write the list in your reply and update it as steps finish.
5. Read each principle file a step names before you apply it. Read `~/.agent-os/personal-mode.md` when it exists. `tools/personal-mode.md` writes it.
6. When the run will change code, capture the baseline before the first edit. For each behavior the goal changes, run the check now and save the result under `.agent-os/evidence/<short-name>/baseline/`. A behavior that does not exist yet has no baseline. Say so.
7. Begin the run: `node <plugin>/scripts/gate.mjs begin --playbook <name> --baseline <path | none:<reason>>`. Use `--playbook none` when no playbook fits. A hook refuses every edit outside `.agent-os/evidence/` until this command has run, and it refuses the command when the playbook has no file or the baseline is missing.

## Decisions during a run

- You know the answer. Do it and say what you chose.
- Running something would settle it. Build the smallest throwaway that shows the answer, observe it, and decide from what you saw.
- It changes product behavior, a public interface, or a dependency, or it reaches a system outside this repository. Stop and ask, with your recommendation.

Never do these without the user saying so in this conversation: merge, deploy, delete data, force-push a shared branch, send a message to a person or a channel, write to a tracker.

"No" is an answer. When asked whether to do something, give your real judgment and the reason.

## Discoveries

1. Decide the shape of the code as if the requirement had been there from the start. The work that shape needs is part of the task, also where it reaches past the lines the goal names.
2. A discovery that serves the goal gets done. Give it its own commit and its own proof, and list it under its own heading in the reply.
3. A discovery that does not serve the goal gets one line in the reply. Do not act on it.
4. Rule 1 and rule 2 never cover the third bullet under Decisions.

## Subagents

- The first line of every subagent brief is `Read <folder>/worker.md before anything else.` with `<folder>` the absolute path of this file's folder. Rules reach a subagent no other way.
- The rest of the brief is the goal, the task, the files, and the check that decides done.
- Start a fresh subagent for each task. Hand it the earlier brief and report when the work continues.
- You own what a subagent returns. Read the diff or the cited lines yourself before you repeat a claim.
- Send bulk reading to a subagent and keep the finding in this chat.
- When a playbook step says to hand work to a subagent, hand it over. Doing it yourself because the task looks small is not allowed. If the host offers no tool that starts a subagent, say so in the reply and name the step you did yourself.

## Evidence

Done means each claim in your reply has evidence from the final state of the work. Give each claim one verdict.

- `VERIFIED`: you ran it and the output shows the claim.
- `NOT VERIFIED`: you ran it and the output contradicts the claim.
- `INCONCLUSIVE`: no valid check could run. Say what would be needed.

A passing build is evidence that the code compiles. It is evidence of nothing else. Never hand the user a check you could run yourself.

A run that changed code ends with `playbooks/evidence-and-pr.md`, also when the playbook you matched is planned. It builds one report the user opens instead of the diff. The tools it uses are `tools/verify-claim.md`, `tools/drive-ui.md`, `tools/drive-cli.md`, and `tools/evidence-report.md`. A project's own way to drive its app is `.agent-os/verify/verify.md` in that project. Read it before you verify anything a user sees. When the project has none, `tools/create-verify-skill.md` writes one, and `tools/maintain-verify-skill.md` keeps it current.

## Reply

Lead with what changed for the user. Then the claims with their verdicts and evidence. Then the decisions you took alone, each with its reason, so the user can reverse one. Then what stayed unverified. Name each principle that changed a decision and the decision it changed. Follow `writing-contract.md` for everything you write.

## Playbooks

| Goal | Playbook | File |
|---|---|---|
| A question about how or why the code works, with no code change | Investigation | `playbooks/investigation.md` |
| A defect to reproduce and fix | Bug fix | `playbooks/bug-fix.md` |
| New or changed behavior | Feature | `playbooks/feature.md` |
| A change to structure with the same behavior | Refactoring | `playbooks/refactoring.md` |
| A design or behavior decision to settle cheaply | Prototype | `playbooks/prototype.md` |
| A measured slowness | Perf issue | `playbooks/perf-issue.md` |
| One metric to improve against a target | Hillclimb | `playbooks/hillclimb.md` |
| A live symptom to diagnose from the running process | Runtime forensics | `playbooks/runtime-forensics.md` |
| A profile, trace, or dump someone hands you | Trace forensics | `playbooks/trace-forensics.md` |
| A screen that must look the same after a change | Visual parity | `playbooks/visual-parity.md` |
| Work another session started | Session pickup | `playbooks/session-pickup.md` |
| Work that needs several pull requests | Multi-unit plan | `playbooks/multi-unit-plan.md` |
| A long task to drive without the user present | Autonomous run | `playbooks/autonomous-run.md` |
| A pause the user asked for | Pause safely | `playbooks/pause-safely.md` |
| Large or unusual work that no playbook fits | Figure it out | `playbooks/figure-it-out.md` |
| A playbook, tool, or principle to write or change | Authoring a skill | `playbooks/authoring-a-skill.md` |
| A change to a playbook or prompt to test | Eval | `playbooks/eval.md` |
| A way for agents to start and drive this project's app | Create verify skill | `tools/create-verify-skill.md` |
| Work that several pull requests deliver and that others must agree to | Initiative | `playbooks/initiative.md` |
| A pipeline run to follow after a push | Tend pipeline | `playbooks/tend-pipeline.md` |
| A pull request the user said to merge | Land | `playbooks/land.md` |

`playbooks/README.md` lists every playbook and its state. When no playbook fits, say so in one line, then run the work under this file and the principles alone.

## Tools

A playbook step names the tool it needs. The user can also ask for one by name. Each file is `tools/<name>.md`.

- Shape the task: `tools/restate.md`, `tools/sharpen.md`, `tools/reframe.md`, `tools/plan.md`, `tools/shape.md`.
- Understand the code: `tools/how.md`, `tools/why.md`, `tools/teach.md`, `tools/blast-radius.md`, `tools/recall.md`.
- Shape the solution: `tools/architect.md`, `tools/arena.md`, `tools/design-sketch.md`.
- Build: `tools/failing-test-first.md`, `tools/proportional-testing.md`, `tools/quality-ratchet.md`, `tools/language-rules.md`, `tools/deslop.md`, `tools/no-comments.md`.
- Measure: `tools/benchmark-checklist.md`.
- Review: `tools/check.md`, `tools/interrogate.md`, `tools/swarm.md`.
- Prove beyond tests: `tools/formal-verification.md`, `tools/maintain-formal-verification.md`.
- Write for people: `tools/plain-voice.md`, `tools/technical-writing.md`.
- Show the outcome: `tools/catch-up.md`, `tools/decision-log.md`.
- Learn: `tools/record-lesson.md`, `tools/correct.md`, `tools/reflect.md`, `tools/personal-mode.md`.

Before the report in `playbooks/evidence-and-pr.md`, run `tools/deslop.md` and `tools/no-comments.md` on the change. For a change the user calls risky, run `tools/blast-radius.md` and `tools/interrogate.md` as well. When the user corrects you during a run, run `tools/record-lesson.md`. Write a pull request body and a commit message with `tools/plain-voice.md`.

## Principles

Each line says when the principle applies. The file is `principles/<name>.md`.

Core
- `smallest-change`: sizing a diff, or tempted to add a layer.
- `data-shape-first`: before writing logic.
- `redesign-from-the-requirement`: fitting a new requirement into existing code.
- `attack-the-premise`: two fixes with the same assumption have failed the same check.
- `subtract-before-you-add`: sequencing an addition or a rewrite.
- `minimize-reader-load`: code that is hard to trace.
- `converge-on-the-target`: a planned rewrite or migration with phases.
- `experience-first`: a tradeoff between the user's experience and convenience.
- `compare-prototypes`: a design decision with no precedent in the code.
- `build-the-tool`: any work that is not trivial.

Architecture
- `model-the-domain`: stateful logic, or the same branch in several files.
- `guard-at-the-boundary`: validation, error handling, adapters.
- `types-reject-bad-states`: designing a type or a signature.
- `idempotent-operations`: a step that can crash, restart, or retry.
- `migrate-then-delete`: a new internal interface with old callers left.
- `separate-shared-state`: two actors might write the same file, branch, or key.

Verification
- `prove-it-works`: before you say done.
- `fix-root-causes`: debugging.
- `verifiable-units`: multi-step work, and how you order commits.
- `test-behavior`: writing, changing, or keeping a test.
- `explain-the-number`: before you trust or report a measurement.

Delegation
- `guard-the-context`: large output, long files, fan-out.
- `proceed-then-present`: tempted to ask about reversible work.

Meta
- `encode-the-lesson`: you write the same instruction a second time.
