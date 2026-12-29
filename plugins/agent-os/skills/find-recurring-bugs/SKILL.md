---
name: find-recurring-bugs
description: Goes through a repository's earlier work to find what had to be fixed again and which bugs came from new features. Use when asked to audit past work, find recurring bugs or fragile areas, or learn from earlier fixes. Not for reviewing a current change.
---

# Find recurring bugs

The result is a short list of patterns that keep costing fixes, each with evidence and one action. Change no product code.

1. Read `.agent-os/traps.md` if it exists. Its `Audited through` line says where the last audit stopped. Judge whether the lessons recorded then have held since.
2. List candidates from inside the repository. The script is next to this file and only reads Git.

   ```sh
   node <this skill's folder>/scripts/history.mjs --since "12 months ago"
   ```

   Use `--after <commit>` to continue from an earlier audit. Use `--fix <regex>` when the project names its fixes another way. Without Node, do the same with `git log` and `git blame`.
3. The script only shows that a fix changed lines from an earlier commit. Read both diffs, and the pull request or issue when available, before calling it a cause. Drop typos, renames and planned follow-ups.
4. Group what remains by cause, such as a missed dependent, an untested state or a rule kept in two places. Separate **fixed again** from **caused by a new feature**.

Report the patterns by cost, with commits, files and days between change and fix. For each, suggest the one action most likely to stop the next one, preferably a test, type or CI check. Say how many fixes were read and what the history cannot show.

Add proven traps to `.agent-os/traps.md` in the form `protect-existing-code` describes, remove the ones that no longer hold, and set `Audited through: <commit>, <date>`. Leave the file uncommitted unless asked.
