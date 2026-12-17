# Guard the context

When: the conversation is filling up with large output, long files, repeated reads, or plans for fan-out.

Send bulk to subagents and keep the findings here. A subagent reads the long file, parses the trace, or searches the repository, and returns the few lines that matter.

Size each phase before you start it. Limit how many files one phase touches. Ask for a summary with citations instead of raw output.

Keep in this chat what you need to decide: the goal, the check, the current state, and the evidence.

The test: is anything in this chat longer than what you need to make the next decision?
