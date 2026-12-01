# Eval

**You own the experiment. Candidates must not know they are being tested.**

Use this to learn whether a change to a playbook, tool, or prompt makes agents do better. An agent that knows it is being judged behaves differently.

1. State the variant under test and the behavior that counts as success. Write three to six concrete criteria for the judge. Candidates never see them.
2. Give each candidate its own folder with the variant in place and whatever an ordinary task would have: a small project, the files it would read. Use names a user would pick. No folder, file, or prompt a candidate sees contains "eval", "test", "judge", "experiment", "score", "compare", or "candidate". Write one prompt that reads like an ordinary request. State the goal, not what is measured. Do not ask the candidate to list what it applied.
3. Start the candidates side by side as subagents, the same prompt to each, at least two per variant, and one blind judge as a fresh subagent, per `tools/arena.md`. Do not tell a candidate that others exist. The judge gets the outputs under neutral labels and the criteria. When two variants are compared, it scores both sets in one pass without knowing which is which.
4. Check what each candidate did from the files it opened and the code it wrote, not from what it says it did.
5. Read every output yourself. When you disagree with the judge, suspect the criteria first.

Hands over: nothing. The user decides from the reply whether to keep the change.

**Reply:** the variant, the criteria, notes per candidate, the judge's verdict, your own reading, and whether to keep the change.
