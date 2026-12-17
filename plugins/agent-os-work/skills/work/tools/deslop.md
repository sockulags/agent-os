# Deslop

Produces a diff with the padding removed.

Run it on the change before it is shown to anyone.

1. Read the diff against the base branch.
2. Remove what the change does not need.
   - Checks and try blocks around code that cannot fail there.
   - Casts that exist only to quiet the type checker.
   - Deep nesting that an early return would flatten.
   - A helper, option, or layer with one caller and no reason to exist.
   - Code that follows a pattern the rest of the file does not use.
3. Keep behavior the same. A removal that changes behavior is a fix, and it gets its own unit.
4. Run the checks that show the behavior is preserved. Save their output in the evidence folder when there is a run.
5. For a playbook that ends with a code report, write the `deslop` receipt in `evidence.json` per `tools/evidence-report.md`. List what was removed and why. If the diff needed no removal, record that decision and its reason. Name the check, its result, and its saved output.

Returns: the removal or the reason nothing was removed, the check, its result, and the saved output.
