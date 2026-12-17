# Plan

Produces a settled contract for one piece of work: the outcome, the boundaries, the decisions, and the check for the whole result. It writes no code.

Match the depth to the work. Do not ask the user which depth to use.

1. Sort the work.
   - A small, clear fix. Write the outcome, the boundary, and the check in three lines. Stop here.
   - A change with one open choice. Read the code first. Run `sharpen.md` when the request is thin and `reframe.md` when the stated problem may be the wrong one. Settle a technical choice with `playbooks/prototype.md`.
   - A change that crosses modules. Run `architect.md` for the shape and `blast-radius.md` for what it reaches.
   - Work that needs several pull requests. Continue with every step below.
2. Read the project's policy, the request, and the code before you ask anything. Check the real flows, states, error paths, and integrations. For a rebuild, list what is kept, replaced, migrated, and removed.
3. Reuse decisions already made. Ask together about unresolved choices only when they materially alter the requested result. Give your recommendation and record the reason.
4. List the changed states by role. Use established layout and interaction patterns for reversible details. Identify any unresolved choice that changes what a user can do.
5. Write acceptance examples: a condition, an action, and the result a person or a caller can observe.
6. Name the check for the whole result: the commands to run and what they must show.
7. Write a file only for an initiative or when the user asks. `playbooks/initiative.md` says where. Otherwise put the contract in the reply, in a form a tracker issue can carry.

The plan is ready when the build can start without inventing what the product should do. Exact code, a full file list, and every step do not need to be decided.

Returns: the outcome, the boundaries, the decisions with reasons, the screens and their state, the acceptance examples, the check, and each question still open.
