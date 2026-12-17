# No comments

Produces a diff whose comments each earn their place, reviewed by a subagent that did not write them.

An author defends its own comments. So a fresh subagent reads them.

1. Start one read-only subagent with the diff and this task:
   > List every comment the diff adds or keeps. A comment may stay only when it is a license header, documents a public interface, links to an issue that explains a constraint the code cannot express, or explains behavior forced by something outside this codebase. Flag every other comment for removal. Where a comment explains a surprise in our own code, name the symbol that should be renamed or reshaped so the comment is not needed. Treat a suppression of a lint or type rule the same way. Change nothing.
2. Read its list. Reject a flag only with proof that the comment is about something the project cannot change.
3. Delete the flagged comments. For each named symbol, give the code the shape it would have had if the reason for the surprise had been known from the start, per `principles/redesign-from-the-requirement.md`. A comment that explains a workaround is fixed by removing the workaround, not by deleting the explanation. When that shape reaches outside the task, keep the code and the comment, and record a discovery in `evidence.json`: where the surprise is, what it works around, and the shape that removes it. That discovery is the material for its own issue.
4. For a comment that says "do not remove" or "do not change", offer a type, a test, or a lint that enforces it. Add it on the user's yes.

Returns: the comments removed, the comments kept with the reason, the symbols reshaped, and what is left open.
