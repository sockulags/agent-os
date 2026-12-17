# How

Produces an explanation of how one part of the code works, good enough for an engineer new to it to start working there.

1. If the scope is unclear, state the scope you chose and go on. The user can redirect.
2. When one or two files answer the question, read them yourself and skip to step 4.
3. Otherwise start one read-only subagent. Its brief follows the Subagents rules in `SKILL.md`. Give it the question and this task:
   > Explore the code and explain it to a senior engineer who has not seen this area. Cover the runtime flow from entry to result, the types that carry the data, where each responsibility lives, and what is not obvious. Cite `file:line` for every claim. Change no file.

   Then open three of the cited lines yourself. If one does not say what the explanation claims, send the subagent's report and the mismatch to a fresh subagent.
4. Present the explanation. Edit for clarity only.

Returns: the flow, the key types, where things live, and the surprises, each with `file:line`.
