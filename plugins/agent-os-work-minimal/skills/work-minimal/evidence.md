# Local evidence

Use an existing project equivalent when available. Otherwise, from the Git project root, set
`rec` to the absolute path of `scripts/evidence.mjs` beside this file. Here is a Codex example.

```sh
rec="$HOME/.codex/skills/work-minimal/scripts/evidence.mjs"
node "$rec" run export filtered "CSV contains only visible rows" -- node --test test/export.test.js
node "$rec" check export
```

Use one unique task name per request and a short label per check. Use lowercase letters,
digits and hyphens. The command after `--` runs directly with its arguments. The recorder
saves stdout and stderr together. Read the log and compare the actual outcome to the
expectation. Exit zero alone cannot prove the behavior. Keep secrets out of commands and logs.

For an existing capture that the command creates or refreshes, add `--artifact path` before
`--` for each required file. Use ignored, project-relative paths to ordinary, nonempty files.
The recorder hashes those files in place. A missing, changed or stale capture invalidates the
check. Run all checks against the same HEAD, index and working files. The recorder includes
new, non-ignored files. Commit or stage changes before the final checks when the project
requires that. A corrected check replaces only its own label and clears any prior review.

## Independent review

Give the reviewer the candidate ID from `check`, the request, exact change and evidence. The
reviewer returns the same ID with a decision, reproduction and limits. As coordinator, record
only the answer you actually received, then check it again before handing off.

```sh
node "$rec" review export "$candidate" "$decision" "$reviewer" "$finding"
node "$rec" check export --reviewed
```

Decisions are `APPROVED`, `CHANGES_REQUESTED` or `BLOCKED`. A stale ID is refused.
`--reviewed` requires a current approval. A recorded adverse decision fails either check.
The recorder detects drift and records a reported decision. It cannot authenticate reviewers
or determine whether a test is meaningful.

## Storage and scope

Each worktree keeps `.agent-os/evidence/.work-minimal/<task>/evidence.json` and one
`<label>.log` per check. The hidden namespace keeps it outside Work's cleanup. Inspect that folder before sharing. Only this task's folder is ignored
by the recorder. Remove it when local proof is no longer needed and no run or review relies
on it. An interrupted writer may leave `.lock`. Check its process has stopped before removing
that lock and rerunning the check.

Use project verification instead for projects without a Git commit, nested repositories,
submodules or commands that need interactive input. Ignored dependencies, services and the
contents behind symbolic links need separate checks.
