# No comments

Produces a diff whose comments each earn their place.

1. Inspect the comments and suppressions in the touched code before freezing the diff. Remove obvious leftovers first. When there are none to assess, stop here.
2. Give the comment check to the independent reviewer already checking the change. On a local edit eligible for self review, check ordinary explanations yourself. Bring in one independent reviewer for directives, lint or type suppressions, public contracts, licenses or changes that can affect behavior. Follow stricter project rules.
   > List comments the diff adds or keeps. Keep license headers, public interface documentation, links explaining an external constraint and explanations of behavior forced by something outside the codebase. Flag the rest. Treat a lint or type suppression as a comment. Name any symbol whose design caused the surprise. Change nothing.
3. Check each flag against the constraint. Remove the workaround that required an explanation when the task covers it, per `principles/redesign-from-the-requirement.md`. For work outside the task, keep the explanation and record the discovery in `evidence.json`.
4. For a simple deletion of an ordinary explanation, confirm the exact diff locally. Skip a separate comment review. When the whole change requires independent review, its answer must still cover the final candidate. Target any re-review at the changed lines and their effects.
5. For a comment that says "do not remove" or "do not change", offer a type, a test, or a lint that enforces it. Add it on the user's yes.

Returns: the comments removed, the comments kept with the reason, the symbols reshaped, and what is left open.
