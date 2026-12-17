# Autonomous run

**You own the stop condition. You define done, then drive to it.**

Use this when the user leaves and wants the work to continue. The user's words "keep going", "don't stop", or "I'm stepping away" start it. It wraps the journey the goal belongs to.

1. State the stop condition as a check that passes or fails: the tests pass, the reproduction is fixed, the count of old callers is zero. A length of time is not a stop condition.
2. Derive limits from the request and project rules. Stay local unless the user authorized publication. Stop at the agreed limit or when no permitted experiment can resolve the blocker.
3. Pick how the run continues. In a session that stays open, work through the task list. When the host offers a way to repeat a prompt on an interval, use it with the stop condition as the prompt. Say which one you used.
4. Each round makes the smallest change the evidence supports, runs the check, keeps the change if the check moved, and reverts it if not. Log each round with `tools/decision-log.md`, as the trigger for long work requires.
5. Fix discoveries only when the requested outcome depends on them. Leave unrelated issues alone.
6. A plateau is not a stop. Change approach. Report a real dead end instead of spinning. Never relax the stop condition to declare success.
7. Use the wrapped journey’s exit once. For code, confirm that `playbooks/evidence-and-pr.md` covers the final state.

Hands over: nothing. It wraps a journey, and step 7 ends that journey.

**Reply:** the stop condition, the rounds run, what was kept and what was reverted, the state of the stop condition, and the log path.
