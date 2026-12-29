---
name: build-or-fix
description: Builds a change and proves that it works. Use when asked to implement, fix, refactor or otherwise change code in a repository. Not for questions, plans or reviews of someone else's change.
---

# Build or fix

The result is the requested change, working, with proof. Stay inside the request. Merging, deploying, deleting data and writing to outside systems need the user's word.

1. Read the project rules, any plan or issue, and the state of the working tree. If a missing decision would change what the user gets, use `plan-change`.
2. Decide how success will be observed before editing. When existing code will change, follow `protect-existing-code`.
3. For a bug, reproduce it and find the cause first. Keep a test that fails before the fix and passes after it.
4. Make the smallest complete change. Remove what it replaces. Note unrelated problems instead of fixing them.
5. Prove it with `verify-change` and the checks that cover what changed. Add tests where a mistake would matter, not for coverage.
6. Read the whole diff against the request. When the change touches permissions, money, stored data, a shared contract or something hard to undo, have a fresh agent review it read-only. Give it the request, the diff and the proof, not your reasoning. Fix the findings that hold, then check again. If no reviewer can be started, say so.

Report what changed, what was run and what it showed, and anything unproven. When you draft a pull request or an issue, follow [writing.md](writing.md).

## Keep the repository's notes true

`.agent-os/verify/verify.md` says how to run and check the project. `.agent-os/traps.md` says what breaks without warning. Before you report, correct or remove any line this work proved wrong. Add a line only for something you had to discover and the next person would have to discover again. Most changes add nothing. Do not ask about it. Include the edit with the change and mention it in one sentence.
