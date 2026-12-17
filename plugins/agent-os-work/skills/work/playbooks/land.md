# Land

**You own the checks before the merge. The user owns the decision to merge.**

Use this only after the user has said, in this conversation, to merge one named pull request. A yes to push or to open the pull request is not a yes to merge. A yes for one pull request does not cover the next one.

1. Read the project's policy for how a merge is done: who approves, which checks are required, which merge method, and whether an agent may merge at all. When the policy says an agent never merges, stop and tell the user to merge.
2. Read the pull request as it is now: the head commit, the base branch, the required checks, the approvals, and the open review threads.
3. Stop when a required check is red or still running, an approval is missing, a thread is open, or the branch conflicts with its base. Say which one. Do not rerun, dismiss, or bypass anything to get past it.
4. Run `node <plugin>/scripts/evidence-report.mjs <run> --check`. When it fails, the report is older than the code, or `evidence.json` changed after it was built. Rerun the checks and rebuild the report before you go on.
5. Tell the user what will be merged: the pull request, the head commit, the base branch, and the merge method. Say what follows the merge in this project, such as a deploy. Wait for a yes to that exact commit.
6. Merge with the method the policy names. Never force-push and never merge your own unreviewed commits on top.
7. Confirm the merge on the base branch. For a run with `retention.json`, record the confirmed merge with `node <plugin>/scripts/cleanup.mjs delivery <run> merged <number>`. If the number differs, leave the evidence protected. Report the merge commit.
8. Stop. Deploying, tagging, releasing, and closing tracker items each need their own yes.

Hands over: nothing. The merge ends the journey, and each step after it needs its own yes.

**Reply:** what was merged and where, the checks and approvals it rested on, and what the merge has started in the project. When you stopped early, the one thing that blocked it.
