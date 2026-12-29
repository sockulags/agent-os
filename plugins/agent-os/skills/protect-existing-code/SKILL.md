---
name: protect-existing-code
description: Keeps a change to existing code from breaking something that depends on it, and leaves the code a little better. Use before editing, refactoring or deleting code whose history or dependents are not fully known, and when planning such a change. Not for new code that nothing uses yet.
---

# Protect existing code

Read `.agent-os/traps.md` if the repository has one. Assume odd code may have a reason until the history, the callers or the data show otherwise.

**Before the edit**

- Find out why the code looks as it does with `git log -L`, `git log -S` and the linked issue or pull request. Say when the reason is a guess.
- Find what depends on it, including what a search for the name misses: database columns, stored values, reports, exports, scheduled jobs, configuration, other systems, and names built from strings.
- Record what the code does today with a test, or with saved output when a test is not practical. If today's behavior looks wrong, report it. Do not correct it silently.

**During the edit**

- Copy a nearby pattern only when it is a good one.
- Clean up only code the task already touches, and only when the recorded behavior proves nothing changed. Keep cleanup in its own commit.
- Leave one lasting improvement when it is safe: a test, a clearer name, a removed duplicate or a written reason. Suggest larger rebuilding. Do not start it.
- When the context cannot be found, make the smallest safe change and say what is unknown.

A trap is one line in `.agent-os/traps.md`: where it is, what breaks, how to check it and which commit or issue shows it. Remove it when a test or the code itself prevents the mistake.
