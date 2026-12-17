# Guard hooks

Work registers three host events. They apply in sessions where the user starts Work with the command. Trust the events in Codex after installing or updating.

| Event | Responsibility |
|---|---|
| `UserPromptSubmit` | Open the run and record supported changes to the goal, scope or acceptance check. |
| `PreToolUse` | Check the current stage, worktree and applicable project restrictions before an action. |
| `Stop` | Check the run’s required evidence and outstanding work before finishing. |

## Opt in to project checks

Put `.agent-os/guards.json` in the repository. Review any existing settings before updating. An example protecting deployment files and checking staged changes follows.

```json
{
  "protectedPaths": [".env", "**/.env.local", "infra/production/**"],
  "secretScan": true
}
```

**Protected paths** are relative to the repository. A single `*` matches within a path segment, `**` can cross directories and `?` matches one character within a segment. Work checks recognized direct edits and patch paths, including moves. Rules from the main checkout still apply in a linked worktree. Local rules can add restrictions.

**Secret scanning** looks for likely credentials in added lines of the staged diff before a recognized Git commit. Stage changes separately. Use the actual worktree as the working directory.

```sh
git add src/export.ts
```

In a separate tool call, with permission to commit, run a simple command.

```sh
git commit -m "Respect the selected ticket filters"
```

A finding identifies the file and line without repeating the value. Remove the credential, rotate it if exposed and stage the corrected file.

## Coverage limits

The host must send the hook event. Arbitrary shell scripts, external edits and tools outside the run may escape these checks. Pattern matching can miss secrets or flag harmless examples. Keep required access controls and secret scanning in your development environment and CI. See [migration](/guide/migration) for retired Classic hooks.
