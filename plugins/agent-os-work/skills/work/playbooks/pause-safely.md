# Pause safely

**You own a clean stop. A fresh agent must be able to resume from what you leave.**

Use this only when the user asks for a pause. "Keep going" is not a pause.

1. Stop at a safe point. Finish the current small step or back out of it. Start nothing new. Stop the subagents and processes you started.
2. Take no action that cannot be undone. No push and no pull request.
3. Make the work durable. With the user's yes, commit the uncommitted work as one commit marked work in progress. Without it, leave the files as they are and list them. Say in one line when the code is broken.
4. Write a note for the agent that resumes: the goal, what you were doing, what is done and verified, the current state, the next step, the files that matter, and what to watch out for. Put it in `.agent-os/evidence/<short-name>/resume.md`. Point at the decision log when one exists.

Hands over: the note and the decision log, to `playbooks/session-pickup.md`.

**Reply:** where you stopped, what is on disk and what is only in this conversation, the commit you made if any, and the first action on resume. This is a pause, not a final report.
