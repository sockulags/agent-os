# Initiative

**You own the intent, the spec, and the plan. You write no product code here.**

Use this for work that several pull requests deliver and whose product decisions someone other than the user must agree to. For smaller work, use `playbooks/feature.md` or `playbooks/multi-unit-plan.md`. Say so and switch.

1. Read what already answers the goal: the project's policy, the folders under `intents/`, linked tracker items, and the code. Reuse an intent that already covers the need.
2. Resolve questions from the project first. Group only the unresolved choices that change the product. Give a recommendation and the consequence of each alternative.
3. Write the three files in one folder.
   - `intents/<YYYY-MM>-<slug>/intent.md`: who needs what, why now, the outcome, what is out of scope, the open questions, and a decision log. Keep it readable in a few minutes. Propose no solution in it.
   - `spec.md` from `tools/plan.md`. Use `tools/design-sketch.md` when a sketch helps distinguish materially different interactions.
   - `plan.md`, from the units of `tools/shape.md`.
4. Give each file a `rev` number. The spec names the intent revision it was built on. The plan names the spec revision. A file built on an older revision is stale. Rewrite it before anyone builds from it. Change an accepted file only through a new review. Raise `rev` and add a line to the decision log with the date, the change, and the reason.
5. Check the plan against the request and existing approvals. Identify the first unit that can start. Do not publish the plan without permission.

Hands over: the plan to `playbooks/deliver-units.md` when the user requested implementation and required product decisions are settled. Otherwise return the plan.

**Reply:** the three paths, the choices made with their reasons, the directions ruled out, the questions still open, and the first unit that can start.
