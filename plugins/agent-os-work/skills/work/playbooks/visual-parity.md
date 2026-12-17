# Visual parity

**You own pixel-exact equality. The baseline is the specification. You do not touch it.**

Use this when a screen must look the same after a change, such as a move to a new styling system. Equality is decided by an image diff, not by eye.

1. Capture the baseline before any change: every state of each component, with the project's verify skill. With no baseline there is no claim of parity.
2. Hold the rules: no change to the capture tool, no change to the baseline, no restructuring only to make a diff pass. If the baseline looks wrong, stop and ask.
3. If the move already happened, use the saved captures from before it. Otherwise move one component at a time per `principles/separate-shared-state.md`.
4. Capture each component again and diff it against its baseline with a script. A difference of one pixel is a fail. Find out what moved.
5. Run `playbooks/evidence-and-pr.md` once for the full change. Include each comparison and any differing pixels.

Hands over: nothing. `playbooks/evidence-and-pr.md` in step 5 ends the journey.

**Reply:** the components moved, the diff result for each, where the baseline lives, and what is left.
