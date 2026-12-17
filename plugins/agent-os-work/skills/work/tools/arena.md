# Arena

Produces one artifact built from several independent attempts at the same task.

Use this when one attempt would lock in the first shape that came to mind.

1. State the artifact each attempt produces. Every attempt gets the same prompt, so the prompt is the contract.
2. Write three to six concrete criteria for what success looks like. They are for picking. The attempts see only the task.
3. Give each attempt its own place to write: a worktree where the project's rules allow one, otherwise its own scratch folder.
4. Start the attempts as subagents in one message, at least three. Each one produces the artifact and a short note on what it considered and rejected. When one fails, go on with the rest and say so.
5. Start one more subagent as a judge. It sees the attempts under neutral labels and scores each against the criteria.
6. Read every attempt in full yourself. Score them criterion by criterion. When you and the judge disagree, read both sets of reasons.
7. Pick the base a future maintainer can extend most easily. Then take from each other attempt the one or two parts worth keeping and fold them in by hand, so the result still follows one idea.
8. Verify the result like any other work.

When the attempts agree, say so and use that shape. When they differ wildly, the task was underspecified. State it again and rerun.

Returns: the artifact, the base and why, each part taken from another attempt, what was rejected, and the verification result.
