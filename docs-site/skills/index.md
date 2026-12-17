---
title: Skills overview
description: Work commands and the optional Classic skills for Claude Code and Codex.
---

# Skills overview

## Work (default)

Start with [work](/skills/work). The other commands are shortcuts for a single task outside a run.
All eleven start only when you invoke them. During a run the agent reads the same methods as needed.

| Skill | Bucket | Invocation | Purpose |
|---|---|---|---|
| [`work`](/skills/work) | workflow | manual | Take a goal through the steps it needs and show the result |
| [`check`](/skills/check) | workflow | manual | Get independent findings on a specific change |
| [`create-verify-skill`](/skills/create-verify-skill) | meta | manual | Record how to run and verify this project |
| [`how`](/skills/how) | workflow | manual | Trace how part of the code works today |
| [`why`](/skills/why) | workflow | manual | Find recorded reasons for a design decision |
| [`teach`](/skills/teach) | workflow | manual | Learn one concept through a project example |
| [`recall`](/skills/recall) | workflow | manual | Reconstruct recent decisions and open work on a topic |
| [`catch-up`](/skills/catch-up) | workflow | manual | Summarize what changed since your last message |
| [`personal-mode`](/skills/personal-mode) | meta | manual | Save your working preferences across runs |
| [`sharpen`](/skills/sharpen) | workflow | manual | Make a request more precise before starting |
| [`reframe`](/skills/reframe) | workflow | manual | Find domain terms for the problem you are describing |

## Classic

The following skills come with `--package all`. Core can also be installed alone using
`--package core`. Dev requires Core.

## The intent chain

Work that outlives a session leaves versioned files in `intents/<id>/`: `intent.md` from
`capture-intent`, `spec.md` from `plan-work`, and `plan.md` from `shape-work`. `deliver-work` claims a
unit with a draft pull request carrying `Intent-Unit: <intent-id>/<unit-key>`, and `check-work`
reviews against the spec. A small fix skips the files. See
[Intent, spec, and plan files](/reference/intents).

## agent-os-core

### Workflows

| Skill | Bucket | Invocation | Purpose |
|---|---|---|---|
| [`capture-intent`](/skills/capture-intent) | workflow | manual | Capture the need behind a wish as a versioned intent |
| [`plan-work`](/skills/plan-work) | workflow | manual | Plan a mission and write it as a versioned spec |
| [`explain-work`](/skills/explain-work) | workflow | manual | Explain or shorten work in plain language |

### Disciplines

Always on; no invocation.

| Skill | Bucket | Invocation | Purpose |
|---|---|---|---|
| [`scope-guard`](/skills/scope-guard) | discipline | automatic | Keep work inside the task; flag drift |
| [`verify-before-done`](/skills/verify-before-done) | discipline | automatic | Fresh evidence before any completion claim |
| [`plain-voice`](/skills/plain-voice) | discipline | automatic | Apply plain voice to documentation, commits, and pull request text |
| [`record-lesson`](/skills/record-lesson) | discipline | automatic | Notice a correction and record the durable lesson behind it |

### Meta

| Skill | Bucket | Invocation | Purpose |
|---|---|---|---|
| [`list-skills`](/skills/list-skills) | meta | manual | List installed skills and how to invoke them |

## agent-os-dev

### Workflows

| Skill | Bucket | Invocation | Purpose |
|---|---|---|---|
| [`design-work`](/skills/design-work) | workflow | manual | Sketch new and changed screens in the project's chosen medium, when the developer wants them |
| [`shape-work`](/skills/shape-work) | workflow | manual | Shape work into delivery units as tracker issues, or plan.md for an initiative |
| [`deliver-work`](/skills/deliver-work) | workflow | manual | Deliver one unit, or a whole intent unit by unit, against its contract |
| [`batch-work`](/skills/batch-work) | workflow | manual | Run isolated ready units and verify the integrated result |
| [`dispatch-next`](/skills/dispatch-next) | workflow | manual | Pick or dispatch one action according to the request |
| [`simplify`](/skills/simplify) | workflow | manual | Review, audit, or remove unnecessary code and solution layers |
| [`init-agent-os`](/skills/init-agent-os) | workflow | manual | Managed policy setup or repository defaults |
| [`check-work`](/skills/check-work) | workflow | automatic | Independently review a candidate and report or fix supported findings |

### Disciplines

<figure class="agent-os-diagram">
  <a href="/diagrams/agent-os-operations-quality.svg" target="_blank" rel="noopener" aria-label="Open the Agent OS operations and quality diagram at full size">
    <img class="diagram-light" src="/diagrams/agent-os-operations-quality.svg" alt="">
    <img class="diagram-dark" src="/diagrams/agent-os-operations-quality-dark.svg" alt="">
  </a>
  <figcaption>Manual setup, dispatch, simplification, and learning workflows sit beside automatic disciplines that guard implementation and review. The diagram predates the core and dev split. Select the diagram to open it at full size.</figcaption>
</figure>

| Skill | Bucket | Invocation | Purpose |
|---|---|---|---|
| [`diagnose-before-fix`](/skills/diagnose-before-fix) | discipline | automatic | Reproduce and root-cause before patching |
| [`proportional-testing`](/skills/proportional-testing) | discipline | automatic | Minimum meaningful regression coverage |
| [`quality-ratchet`](/skills/quality-ratchet) | discipline | automatic | Decide the shape first, then compare entry and candidate evidence without score gates |

The agent-os-dev hooks back several disciplines: the quality-ratchet Stop gate, and the guard hooks
described in [Guard hooks](/reference/guards).

## Invocation

Manual skills are opted into explicitly on both platforms. In Claude Code they carry
`disable-model-invocation: true` in their frontmatter and are typed as `/<skill>` when installed
directly, or `/agent-os-work:<skill>`, `/agent-os-core:<skill>` and `/agent-os-dev:<skill>` through the plugins. In Codex
they carry an `agents/openai.yaml` with `policy.allow_implicit_invocation: false` and are typed as
`$<skill>`.

Automatic skills carry neither switch. Their descriptions name the situation and boundary clearly
enough to trigger only when useful; `check-work` may also be explicitly named with `report`, `fix`,
or `ci`.

## Retirement

A retired skill moves to the repository's root `deprecated/` folder rather than being deleted. That
folder sits outside the plugin roots, so its contents are never distributed, and a skill re-enters
a package only by passing the [definition of done](/reference/writing-skills)
again. `understand-work` became `capture-intent`; `notice-lesson` merged into `record-lesson`; and
`simplifier`, `simplifier-review`, and `simplifier-audit` merged into `simplify`.
