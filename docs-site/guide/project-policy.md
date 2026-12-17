# Project policy

Put shared rules near the code. A project policy tells the agent which choices it can make, which checks matter and what requires a person.

## What to commit

Use `AGENTS.md` for Codex and `CLAUDE.md` for Claude Code. If your team uses both, keep the same obligations in both files. Link to tested instructions in `.agent-os/verify/verify.md` and keep machine-specific preferences outside the repository.

```md
## Orders

- Run the local checkout against the test payment service.
- Preserve the original transaction ID when retrying a refund.
- Follow .agent-os/verify/verify.md and show the final ledger entry.
- Ask the payments owner before changing the production schema.
```

## Keep it useful

Write a rule when it prevents a specific recurring failure. Include the affected area and an observable check. Remove obsolete commands when the workflow changes. Use [guard hooks](/reference/guards) for supported path and staged-change checks and CI for rules that must apply to every contributor.

See [global policy](/guide/global-policy) for the instructions the installer manages.
