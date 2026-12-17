# Maintain formal verification

Produces formal checks that describe the code as it is now, and for each failure a verdict: the check drifted, or the code has a defect.

A check that still passes on a model of code that no longer exists looks like a proof. That pass is the dangerous case. Edit only the models, the harnesses, the properties, and the files under `.agent-os/verify/formal/`. Never edit product code in this pass.

1. Find the checks under `.agent-os/verify/formal/`. With none, stop and point at `formal-verification.md`. For each check, read the property, the code it covers, the bounds, the command, and the commit where it was last confirmed.
2. Run each check once before you change anything. Record the result. A pass here says the old description still holds. It does not say the code is right.
3. Read every change to the covered code since that commit. Follow code that was renamed, split, or moved. Look for new code that writes the state a check guards. Sort each change.
   - No effect on what the check describes. Decide this from the model, not from the commit message.
   - The check no longer describes the code. A step became two, a branch came or went, a value has a new range. The model must change.
   - The promise changed on purpose. Cite the evidence: a test, a changelog line, a commit message. The property must change.
   - The promise may be broken. Nothing says it was meant. Treat a failure as a defect.
4. Update the model from the code before you rerun. Do not shape it by what makes the check pass. Keep the bounds, or say in the reply that you reduced one.
5. Rerun. After a pass, break the new code the way the property guards against and confirm the check catches it. After a failure, replay the counterexample against the real code step by step. A step that cannot happen means the model is wrong. When every step can happen, it is a defect. Name the commit that brought it in.
6. Update the file for each check and set its commit to the one you checked. Leave the commit alone for a check you could not bring back in line.

Give each check one outcome: `in sync`, `updated`, `defect`, or `blocked`. A check can be `updated` and `defect` at once.

Returns: each check with its outcome, what changed in it and why, the break that showed it can still fail, each defect as steps in the code's words, and what the checks still do not cover.
