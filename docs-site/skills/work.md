---
title: work
description: Take a goal through the steps it needs and show the result.
skill-description: Starts Agent OS Work. Picks a journey and its first stage for a goal, runs the stages, and ends in evidence the user can judge without code.
summary: Take a goal through the steps it needs and show the result
---

# work

**Bucket:** workflow · **Invocation:** manual · `/work` (direct Claude), `/agent-os-work:work` (Claude plugin), or `$work` (Codex)

Describe the outcome in your own words. Include a reason and a way to tell when it works if you know them. The agent checks the project, asks early about choices that affect the outcome, and picks the stages. A question ends in an answer. For a build, expect an observable check, independent review for consequential changes and a report that names gaps. Put the command first so the hooks can open the run.

## Example

```text
/work Let support export just the filtered tickets. The file should open in Excel.
```

Exercise the export with and without filters and inspect the file. Report what actually worked.

See [Getting started](/guide/getting-started) for setup and migration.

## Follow a larger change

The lead checks prerequisites and existing owners before assigning units. Independent writes can
run in separate worktrees. After unit reviews, a fresh reviewer examines the combined change.
See [delegation](/guide/delegation) and [independent review](/guide/review).

Within a run, [project guards](/reference/guards) can protect paths and inspect staged changes
for likely secrets. Keep required always-on checks in CI.
