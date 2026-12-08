# Multi-unit plan

**You own the plan, not the code. The plan is a checklist someone runs box by box.**

Use this for work that needs several pull requests and a plan the user alone approves. The plan is the result. Do not implement.

1. When the change is one or two files with an obvious approach, skip the plan. Say so and go to `playbooks/feature.md`.
2. Settle open questions with `playbooks/prototype.md` before you write. Ask the user only about what the product should do.
3. Write the plan as a file. Open with what changes, the units in the order they land, and which units wait for which. Then one section per unit, with boxes for what it depends on, the files it may touch, the one change it makes, and what a user sees afterwards. One unit is one change with its own evidence, per `principles/verifiable-units.md`. When the units are phases of one rewrite or migration, name the end state they move toward, per `principles/converge-on-the-target.md`.
4. Give each unit a live check with a concrete scenario and what counts as a pass. Tests alone do not verify a unit. Mark the units that change how a user interacts with the product. They wait for the user's review.
5. Hand back the plan path and stop. Work starts on the user's yes.

Hands over: the plan with its units, to `playbooks/deliver-units.md`, on the user's yes.

**Reply:** the plan path, the units with what each waits for, the units that need review, and what stays unproven.
