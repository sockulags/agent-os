# Quality ratchet

Produces a before and after comparison of the code a change touches, so the code ends no worse than it started.

1. Before the first edit, record the entry state of the files you expect to touch: the lint result, the type check result, the line count per file, and the dependency list. Save it as `baseline/quality.txt` in the evidence folder.
2. Decide the shape the touched code should have with this change in it. Read `principles/redesign-from-the-requirement.md` and `principles/subtract-before-you-add.md`. Delete what the change makes dead before you build.
3. After the change, record the same four things as `treatment/quality.txt`.
4. Compare the two files. Explain each difference in one line.
   - A new lint or type error. Fix it.
   - A new suppression, cast, or skipped test. Remove it or name the reason in the reply.
   - A new dependency. Stop and ask, per the entry's rule on decisions.
   - A file that grew much more than the behavior it gained. Run `deslop.md` on it.
   - An old path left beside the new one. Move its callers and delete it.
5. Keep the cleanup inside the code the change touches and the callers it must move. Report one larger reshape you saw in one line. Do not start it.

A count is a signal and not a score. More lines can be right when they carry a real boundary. Fewer lines can be wrong when they hide one.

Returns: the two files, each difference with its one-line reason, and the one larger reshape when there is one.
