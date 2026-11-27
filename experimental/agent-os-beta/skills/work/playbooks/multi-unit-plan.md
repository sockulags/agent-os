# Multi-unit plan

**You own the plan, not the code. The plan is a checklist someone runs box by box.**

Use this for work that needs several pull requests. The plan is the result. Do not implement.

1. When the change is one or two files with an obvious approach, skip the plan. Say so and stop.
2. Settle open questions with `playbooks/prototype.md` before you write. Ask the user only about what the product should do.
3. Write the plan as a file. Open with what changes, the units in the order they land, and which units wait for which. Then one section per unit.
4. One unit is one change with its own evidence. Each section has boxes for what it depends on, the files it may touch, the one change it makes, what a user sees afterwards, and how it is verified.
5. Tests alone do not verify a unit. Each unit names a live check with a concrete scenario and what counts as a pass.
6. Mark the units that change how a user interacts with the product. They wait for the user's review.
7. Hand back the plan path and stop. Work starts on the user's yes.

**Reply:** the plan path, the units with what each waits for, the units that need review, and what stays unproven.
