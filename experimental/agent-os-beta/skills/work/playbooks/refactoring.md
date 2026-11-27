# Refactoring

**You own the contract. The structure changes. The behavior does not.**

Use this for a change to structure with the same behavior. When the cleanup shows a missing feature or a real defect, split that out and finish the structural change first. A redesign that changes behavior is `playbooks/feature.md`.

1. Pin the behavior before anything moves. Read the code to learn what it promises. Write a test, a snapshot, or a script that records what it does now. A type check and a lint are not a pin. Save the pin's output as the baseline.
2. Name the structure the code is missing. Read `principles/model-the-domain.md`. Plain code stays when its shape is clear and local. The new shape must remove branches or impossible states, not add a layer.
3. Name the target: the modules, types, and calls as you would build them today. Read `principles/redesign-from-the-requirement.md`. When the target crosses a function boundary, run `tools/architect.md`.
4. Subtract first. Delete dead code, wrappers with one caller, and validators that guard nothing. Read `principles/subtract-before-you-add.md` and `principles/smallest-change.md`.
5. Hand the mechanical edits to one subagent. This step is not optional. The brief names the files, the names that move, and the pin that must stay green. Move in small steps that each keep the pin green. For a changed internal interface, move every caller and delete the old one in the same change, per `principles/migrate-then-delete.md`.
6. Check every rename against the files yourself. A rename misses strings, documents, and references by name.
7. Run the pin again. Its output must equal the baseline. For a large change, diff the old output against the new with a script.
8. Decide whether the change earned its place. Read `principles/minimize-reader-load.md`. If no reader has less to trace or less to hold in their head, revert it.
9. Run `playbooks/evidence-and-pr.md`. The claim is that behavior is unchanged, and the pin is the evidence.

**Reply:** the structure that changed, the pin you held it against, the proof that behavior is the same, what a reader no longer has to trace, and what you reverted.
