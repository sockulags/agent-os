---
title: Project policy
description: Record repository-specific commands, boundaries, conventions, and delivery defaults.
---

# Project policy

Work reads the repository’s existing instructions. Keep the commands that reliably exercise
the product in [`.agent-os/verify/verify.md`](/skills/create-verify-skill). Check rules that point
to retired or Classic commands before switching.

## Classic project setup

The steps below use the Classic Dev package.

Project policy holds repository-specific facts that should not be hardcoded into reusable skills.
It lives in the repo's existing `CLAUDE.md`, `AGENTS.md`, or a small `policy.md` that those files
point to, because a host loads only its own file.

`init-agent-os` inspects the repository before asking questions. Before writing, every live
host-consumed policy surface must have unambiguous ownership and precedence. Shared identical content
or a clear canonical cross-reference is sufficient; duplication is not required. Selecting one file
while conflicting applicable rules remain elsewhere is forbidden. If ownership or the write target
cannot be resolved, the agent asks one ownership question and blocks the write.

It keeps completeness internal so the written policy remains sparse: every applicable material fact
reaches one terminal state—evidenced or confirmed, `N/A`, explicitly deferred/open, or conflicting.
Silence is not a default. Only an unresolved policy ownership/write-target conflict blocks writing;
other explicitly deferred fields may be recorded concisely under **Open setup questions**.

Record only durable behavior-changing defaults:

- canonical policy ownership and instruction surfaces;
- delivery boundary, stopping point, and external-effect conventions;
- verification commands and ground truth, including manual checks when commands are insufficient;
- a one-line pointer to `.agent-os/workflow.md`, which holds the routes, the tracker, where
  information goes, and the finishing tasks (see [Workflow file](/reference/workflow-file));
- branch naming, stable plan and decision-ticket identities, dependencies,
  and epic ownership;
- maintenance location for durable lessons and gotchas;
- only conditional sections supported by repository evidence: frontend/rendered QA,
  package/release/docs, CI/deploy, auth/security/billing/external writes,
  database/migration/concurrency, batch/monorepo, and native/desktop.

The direct request has higher authority than defaults. A policy can grant standing delivery
behavior; absence does not imply permission for merge, deploy, destructive cleanup, or external
effects. Tracker readiness is not authorization: tracker maintenance needs an explicit mandate and
does not silently change acceptance, owners, delivery scope, or closure.

`init-agent-os` asks the `## Working agreement` every first run, because preferences cannot be read
from a repository, and then asks one unresolved material fact at a time, with a recommendation and
consequence. It records explicit deferrals under **Open setup questions**. Run it again later to
change something: it shows what is set, flags drift, asks what you want to change, and writes only
that. It does not write
`N/A` fields, interview history, or the completeness ledger. It writes the smallest useful policy,
preserves unrelated instructions, and shows all changed policy surfaces in the resulting diff; the
invocation itself authorizes that setup write.

## Repository files beside the policy

Repository mode also writes, when absent and shown in the diff:

- `.agent-os/workflow.md`: how work moves through the repository, in its own file so the policy
  stays short;
- `.agent-os/guards.json`: protected paths, frozen intent and spec globs, and the secret scan for the
  [guard hooks](/reference/guards);
- `.agent-os/quality.json`: the main test command as a `required` check, which quality-ratchet's Stop
  gate enforces after the developer runs its `trust` command once;
- `REVIEW.md`: focus areas, severity tiers, what blocks, and a cap on minor findings for
  [check-work](/skills/check-work);
- for GitHub Actions repositories, the `lint-intents` and `agent-review` workflows.

A `CODEOWNERS` entry naming who approves `intents/**/intent.md` and `intents/**/spec.md` is proposed
but not written, because it changes who must review other people's work.

## Tracker mandate

`shape-work` may create the new issues it shapes in the project's tracker without a mandate. When
the agent should do more there, such as update or comment on other issues, the workflow file gets a
`## Tracker mandate` section, which may also sit in the policy itself, that names what the agent may create, update, and comment on. It always
states that the agent never changes priority, assignee, or acceptance, and never closes items.
Without that section, no skill writes to a tracker beyond those new issues; corrections stay local and the unsynced delta is
reported. Team-specific tracker conventions, such as how Jira keys map to units, belong in the
workflow file or a team's own plugin, not in Agent OS.

Keep the policy alive by updating facts that repeatedly affect work. Do not turn one-off preferences
or speculative guardrails into permanent process.
