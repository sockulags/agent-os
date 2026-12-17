# Record lesson

Produces a changed course after the user corrects you, and a recorded rule when the mistake would come back.

1. Name the gap in one sentence: what you assumed and what the user wanted. Change course. Do not argue.
2. Ask whether a later session that never saw this conversation would make the same mistake.
   - No. It was missing context, an unclear word, or a changed mind. Record nothing and continue.
   - Yes. Go on.
3. Write the smallest rule a later agent can act on, with the failure that led to it.
4. Pick where it holds. A rule about this repository goes in the project's policy file. A rule about how the user works goes in the file `personal-mode.md` keeps.
5. Pick the strongest way to hold it, in the order `correct.md` gives: design the mistake away, make a type or a lint refuse it, test the behavior, and write prose last.
6. Search the target for a line with the same meaning. Change that line. Delete a line the lesson proves wrong.
7. Offer the rule to the user with its text ready. Continue the task while they decide. Write it only on their yes, and show the diff.
8. When the same correction arrives for a rule that is only prose, move it up one level. Do not reword it.

A change that makes the mistake impossible is often larger than the task. Offer it in one line and record the prose rule until it lands.

Returns: the gap in one sentence, the rule and where it went, what enforces it, or the line "nothing recorded" with the reason.
