# Correct

Produces changes to the repository that make a repeated mistake impossible.

Assume every contributor is an agent that sees only the files it opened, copies the nearest example, and takes the shortest way that compiles.

1. Read recent commits, reverts, review comments, and comments that explain workarounds. Group the mistakes into classes. A class counts once it has happened twice. When the mistakes are in how this package is used, read `~/.agent-os/runs.jsonl` as well. Each line is one run. Look for a step that runs skip, a tool that no run opened, a stage where stops were refused, and the same correction twice.
2. Fix each class at the highest level that works.
   1. Design it away. One owner per piece of state, one supported way per task. Delete the old way an agent would copy.
   2. Make the type refuse it. If wrong code still compiles, add a lint or a check whose error names what to use.
   3. Test the behavior. Fix a test that passes when the behavior breaks.
   4. Write a rule in a document last, and only for what needs judgment. Nothing fails when an agent skips it.
3. Fix the most frequent classes first, one unit each. Show each new check failing on a real past mistake.
4. Keep a table in the project's instructions that pairs each rule with what enforces it. Drop a rule once its mistake cannot happen.
5. In this package, a new line of text replaces or merges with an old one. Change a file only on the user's yes.
6. After a review of this package, run `node <plugin>/scripts/gate.mjs review`. The count of runs since the last review starts again. The entry says where `<plugin>` is.

Read `principles/encode-the-lesson.md`.

Returns: each class with its evidence, the level you picked, and why a higher level did not work.
