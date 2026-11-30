# Initiative

**You own the intent, the spec, and the plan. You write no product code here.**

Use this for work that several pull requests deliver and whose product decisions someone other than the user must agree to. For smaller work, use `playbooks/feature.md` or `playbooks/multi-unit-plan.md`. Say so and switch.

1. Read what already answers the goal: the project's policy, the folders under `intents/`, linked tracker items, and the code. Reuse an intent that already covers the need.
2. Run `tools/restate.md`. Then find the need behind the wish. Ask about each point that would change the goal, one question at a time, with two or three different answers and your recommendation. Stop when the answers stop changing the goal.
3. Write `intents/<YYYY-MM>-<slug>/intent.md`: who needs what, why now, the outcome, what is out of scope, the open questions, and a decision log. Keep it readable in a few minutes. Propose no solution in it.
4. Run `tools/plan.md` and write its result as `spec.md` in the same folder.
5. For each screen the spec leaves open, ask once whether the user wants sketches. On yes, run `tools/design-sketch.md`. On no, record the screen as left to the build, with what the build may decide.
6. Run `tools/shape.md` and write its units as `plan.md` in the same folder.
7. Give each file a `rev` number. The spec names the intent revision it was built on. The plan names the spec revision. A file built on an older revision is stale. Rewrite it before anyone builds from it.
8. Change an accepted file only through a new review. Raise `rev` and add a line to the decision log with the date, the change, and the reason.
9. Stop and hand the three files to the user. Commit them and open a review only on the user's yes. Never merge the review.

Begin the run with `--baseline "none:planning files only"`. Each unit is built later under `playbooks/feature.md`, one run per unit.

**Reply:** the three paths, the choices made with their reasons, the directions ruled out, the questions still open, and the first unit that can start.
