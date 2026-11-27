# Interrogate

Produces the findings that survive when independent subagents try to break a change. A finding survives only when a run shows it.

Report the findings. Do not fix them here.

1. Fix the scope: what the user names, or the diff of the branch against its base including uncommitted work. State what the change is meant to do, from the request and the commits.
2. Start at least three subagents in one message, each in its own worktree or scratch copy, each with the scope, the intent, and this task:
   > Break this change. Prove each finding with a run against the real code: a failing test, a script, or command output that shows the wrong behavior. Report each finding with a title, the exact command, the output it printed, and the output the intent requires. Leave out anything you did not run. That covers style, naming, structure, and risks that need a later change to matter. No findings is a valid result.
3. Rerun each finding's command yourself. Keep a finding when the output shows the failure and the failure breaks the intent. Drop the rest.
4. Merge findings that share a cause.

The subagents run on the same model family here. They are independent because each starts with no knowledge of how the change was written.

Returns: the intent, each kept finding with its command and output, and the count of dropped findings per subagent with the reason.
