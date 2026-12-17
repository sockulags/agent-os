# Catch up

Produces what changed since the user's last message, and every decision that waits on them, readable in two minutes.

Change nothing while you report.

1. Collect what happened since the user's last message: your own work, what subagents reported, and the current state of each branch, pull request, and pipeline run this session touched. Check each number against where it comes from.
2. List what waits on the user: a product choice, an approval, an action that cannot be undone, access you lack. Work you can still do yourself is not on the list. Never invent an item.
3. Open with one sentence that says what waits on them, or that nothing does.
4. Say what happened in under 100 words. Show a screenshot or a small diagram where one explains it faster. Say "the tests pass", not the tool's wording.
5. For each waiting item, give the decision, your pick, what it changes for users, the evidence behind your pick, and its risk. Put the riskiest first.

Leave out hashes, paths, and commands unless the user needs one to act.

Returns: one opening sentence, a short account of what happened, and the waiting items with a pick for each.
