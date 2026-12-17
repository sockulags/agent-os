# Troubleshooting

Start with a read-only inventory. Remove `--offline` to compare the installed version with npm.

```sh
npx @sockulags/agent-os@latest doctor --offline
```

## Work did not start

Put the command at the beginning of the message. Use `/work` for direct Claude Code, `/agent-os-work:work` for its plugin or `$work` for Codex. Start a fresh session after updating. In Codex, trust Agent OS in `/hooks`. A mention later in a sentence does not start a run.

## Two sets of instructions appear

Check both user and project installs and the native plugin list. A local copy can shadow a user install. Finish any open run and follow [Moving to Work](/guide/migration). Review old policy references to retired commands.

## The installer refuses to overwrite a skill

Inspect the named folder and save any personal changes. Move a conflicting personal skill to a distinct name before retrying. If diagnostics report broken policy markers, [repair the managed block](/guide/global-policy) first.

## An edit or commit was refused

Read the hook’s message and confirm the registered goal, stage, baseline and worktree. Check [project guards](/reference/guards). If scanning is enabled, stage changes separately and use a simple commit in the target worktree. Resolve a protected path with the owner.

## A report is stale or blocked

Check the current diff, changed acceptance criteria and available reviewer. Repeat the affected checks and rebuild the report. Missing startup instructions can be fixed with [create-verify-skill](/skills/create-verify-skill). A compacted run is historical. Start a new run to verify it again.

## Storage keeps growing

Preview [cleanup](/reference/work-records) and inspect the reason for each retained run. Check whether a delivery is still marked pending or open. Record a merge only after confirming it.
