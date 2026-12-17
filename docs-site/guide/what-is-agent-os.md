---
title: What is agent-os?
description: The authority, workflow, discipline, and evidence model behind agent-os.
---

# What is agent-os?

Agent OS gives Claude Code and Codex a way to handle a request from the first question
to evidence you can inspect. **Work** is the default. Start with `/work` in Claude Code or
`$work` in Codex. Describe what you want to be different. You can include a reason and a test.

The agent reads the project before asking questions. It chooses the steps that fit the request,
handles reversible choices and asks you to resolve decisions that affect the outcome.
A request for advice stays read-only. A request to build continues through verification.

The hooks follow a run from its opening prompt through its evidence report. Changes to the
acceptance check make earlier evidence stale. An independent reviewer checks consequential work.
The report tells you what was checked, what happened and what remains uncertain.

[Get started](/guide/getting-started) or [choose a command](/guide/where-to-start).

## Classic

The earlier workflow remains available with `--package all`. Choose it when you want to select
each planning and delivery step yourself or rely on passive development guards.
The rest of this page describes that workflow.

**agent-os-core** holds the skills that help any agent work: capturing what is needed as a versioned
intent, planning decisions and ground truth as a spec, explaining or shortening work in plain
language, keeping scope, proving claims with fresh evidence, and keeping durable lessons. It is
useful for product, documentation, and analysis work as well as code.

**agent-os-dev** holds the skills that need code and Git: shaping delivery units, delivering them
against ground truth with draft pull requests, independent review in a session or in CI,
reproducing bugs before fixing, proportional testing, simplification, and repository setup. Its
hooks enforce the rules that must hold. It requires agent-os-core.

## Two kinds of skill

**Most workflows** are manually invoked. They structure coherent planning, bounded shaping, parallel
batches, delivery, dispatch, durable lessons, and setup. The automatic `check-work`
workflow is the exception: it activates for supported code-review requests and can also be named
explicitly.

**Disciplines** activate from the situation: diagnose an unknown failure, contain scope drift,
verify a completion claim, and treat a developer correction as a misunderstanding signal.

## Authority follows the developer

A request to inspect, plan, or review is read-only apart from the requested artifact. A request to
implement authorizes in-scope repository changes. Merge, deploy, destructive cleanup, and effects on
external systems or people require the request or project policy to include them.

agent-os does not ask for a second permission already carried by the request. It asks when a material
product decision remains unresolved.

## Compact programs

Skills define objective, working surface, boundaries, ground truth, loop, and exit. They lock the
contract while leaving local tactics to the agent. Deterministic operations live in scripts and
tests rather than prose.

Everything remains plain Markdown in a Git repository and ships with adapters for both tested
hosts.

Next: [Getting started](/guide/getting-started).
