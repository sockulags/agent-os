---
pageClass: flow-page
aside: false
title: Delegation
---

# Delegation

The lead agent owns the outcome. It can keep a small task local or split a larger change when the host permits delegation. Follow the shared dependency in this example.

<WorkFlow example="units" />

## When work can run together

A unit needs a clear owner, ready inputs and a check. The lead checks open branches, pull requests and prerequisites before dispatch or resume. Concurrent builders need separate worktrees and disjoint writes. A changed decision sends dependent units back for a plan check.

## What a builder receives

A useful brief includes the target behavior, permitted files, constraints, a concrete example and a way to verify the result. For the email job, a safe test mailbox and a fixed time zone make the result reproducible.

## Who checks the combination

Each implementation unit gets a review from someone who did not write it. A fresh reviewer inspects the full change against the base branch. The lead repeats the user-facing check across the integrated units and records progress in `.agent-os/evidence/<run>/run-log.md`.

## Choosing a model

The lead selects a role first. A reader can use a smaller model, while a builder and an independent reviewer need enough capability for the change. The [role guide](https://github.com/sockulags/agent-os/blob/main/plugins/agent-os-work/skills/work/roles.md) provides Claude Code defaults. Follow user and project settings and the models the host supports.

If the host cannot provide the required independent review, [report the gap](/guide/review) before claiming readiness.
