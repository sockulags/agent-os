# Evidence and storage

A code-changing run writes its report to `.agent-os/evidence/<run>/summary.md` in the main checkout, even when the agent works in a different worktree. The evidence directory is ignored by Git.

## Inspect a claim

Read what the agent tried, what it observed, what the reviewer found and any missing check. A current report can still describe a failure. The optional HTML report places the diff and artifacts beside the claims.

From a plugin checkout, replace `<plugin>` with its absolute path. For a direct install use the installed `skills/work` directory. Replace `<run>` with your run name.

```sh
node <plugin>/scripts/evidence-report.mjs <run> --check
node <plugin>/scripts/evidence-report.mjs <run> --html
```

## Keep a run

A background process checks local storage at most once per 24 hours per active checkout. It needs no model or network. Preview cleanup, then pin anything you need to keep.

```sh
npx @sockulags/agent-os@latest storage
npx @sockulags/agent-os@latest cleanup --dry-run
npx @sockulags/agent-os@latest pin ticket-export
```

## Retention schedule

Age counts from the last end or close. Open, paused, pinned, session-held and pending publication or pull request runs stay protected.

| State | Action |
|---|---|
| No change | Delete after 7 days |
| Verified | Compact after 14 days |
| Closed with a blocked, interrupted or unverified outcome | Compact after 30 days |
| Other eligible closed history, including compacted runs | Delete after 90 days |

Compaction removes known heavy artifacts and retains `run.json`, `retention.json`, `summary.md` and any `decisions.tsv`. A compacted run cannot resume. Deletion also removes the matching local decision copy. Older runs without retention metadata, unknown files, links and active baseline references may keep a run protected. The global `~/.agent-os/runs.jsonl` log and team memory are separate.

## Release a hold

Unpinning restores the original age. Manual cleanup is permanent. Review the dry run again first.

```sh
npx @sockulags/agent-os@latest unpin ticket-export
npx @sockulags/agent-os@latest cleanup --dry-run
npx @sockulags/agent-os@latest cleanup
```

Cleanup reads local delivery records. It never polls GitHub. If a PR was opened outside Work, pin the run or record the PR from the correct checkout. Record a merge only after it happens.

```sh
node <plugin>/scripts/cleanup.mjs delivery ticket-export open 142
node <plugin>/scripts/cleanup.mjs delivery ticket-export merged 142
```
