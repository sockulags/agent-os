# Recall

Produces a short brief of where the user's recent work on a topic stands, rebuilt from their own sessions and the shared record.

Use this before starting or resuming work. To continue one specific earlier session, use `playbooks/session-pickup.md`.

1. Fix the scope first and say it back: the time window, with the last seven days as the default, the topic, and this project only. Never read another project's sessions unless the user asks.
2. Search this project's own session transcripts for the topic. With many sessions, give slices to parallel subagents. Each one returns, per session: the goal, the decisions, what is open, what went wrong, and the branches and pull requests it touched.
3. When the topic names a feature, file, or defect, also read the shared record: the commits, the pull requests, and the issues you can reach. An empty result is a finding.
4. Check what you found against the live state with git: which branches exist, what is merged, what is open.
5. Write the brief. Stay on the topic.

Returns: at most five lines on where the work stands, one line per thread with its state, the problems that keep coming back, and the one most useful next action.
