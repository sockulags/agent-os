---
name: writing-skills
description: Doctrine for writing and validating agent-os skills. Use manually before creating or editing any SKILL.md, description, or eval case in this framework. Not for ordinary coding tasks that do not touch skill files.
disable-model-invocation: true
---

# Writing skills

Write a skill as a compact program for an agent, not a transcript of how one successful run happened.

## Contract

Make these elements discoverable without forcing headings when prose is clearer:

- **Objective:** the observable result.
- **Inputs:** the minimum context and tools to inspect.
- **Working surface:** what the agent may create or change when the request authorizes it.
- **Boundaries:** product decisions, destructive actions, or external effects the request does not cover.
- **Ground truth:** the checks or observations that decide success.
- **Loop:** inspect, act, evaluate, and adapt.
- **Exit:** the delivered artifact, evidence, or precise blocker.

The description states the purpose, when to use the skill and when not to. Name the skill after the task,
because Codex lists skills by name without their descriptions. Every distributed skill can be chosen by
the model. Name no tool that only one host has.

Keep a skill as short as it can be. What is true for one repository belongs in a file in that repository,
which the skill points to and which must be allowed to be missing.

## Freedom and control

- Lock objectives, boundaries, ground truth, and stop conditions. Let the agent choose local tactics.
- The developer's request is the authority boundary. Do not add a second approval ceremony for work
  the request already asks the agent to perform.
- Ask the developer only when an unresolved product choice would materially change the outcome.
- Use prose for judgment, examples for preferred shapes, and scripts for exact transformations.
- Add ordering only where changing the order causes a demonstrated failure.
- Keep references one hop away and load them only when the task needs them.
- Keep the contract a run must obey, including stop conditions and gates, in `SKILL.md` itself.
  After compaction a host re-attaches only the start of an invoked `SKILL.md`, not files it read;
  the validator caps `SKILL.md` at 18,000 characters for that reason.

## Enforcement ladder

Choose the lowest layer that can reliably stop the failure:

1. **Deterministic invariant → test or lint.** Machine-checkable repository facts belong in an
   executable validator with a red case.
2. **Fragile operation → script, hook, or CI.** Put parsing, identity, idempotency, and exact writes
   behind one deterministic operation.
3. **Semantic judgment → skill plus eval.** Use prose for reasoning that depends on meaning, then
   test it with trigger cases and blind forward tests.
4. **Context or preference → policy.** Record project-specific defaults where the agent reads them
   at decision time.
5. **Product intent → developer decision.** Ask only for the unresolved choice, with a recommendation.

Start from observed failure evidence and recurrence risk. Do not promote a preference into
infrastructure or leave a deterministic invariant as a reminder.

## Anti-patterns (delete on sight)

- **No-ops**: lines the agent already does by default.
- **Tactic locks**: prescribing the method when several methods can satisfy the contract.
- **Duplication**: one source of truth per meaning; link, do not restate.
- **Sediment**: stale layers from old iterations; prune when editing.
- **Audit theater**: receipts, states, or logs that do not protect recovery, correctness, or trust.
- **Authority theater**: asking again for permission already granted by the direct request.

## Definition of done: a skill is not finished until

1. `node scripts/validate-agent-os.mjs` passes.
2. At least two `Use` and two `Skip` cases in [trigger-cases.md](trigger-cases.md) describe the intended boundary.
3. The skill's line agrees in `README.md`, `docs-site/skills.md` and `docs-site/.vitepress/theme/skills.json`.
4. Risky or complex behavior has a blind forward test against the observable contract, not the
   preferred reasoning trace.
