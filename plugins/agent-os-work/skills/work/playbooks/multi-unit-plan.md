# Multi-unit plan

**You own the plan, not the code. The plan is a checklist someone runs box by box.**

Use this when the work needs several units and existing product decisions suffice. For outstanding decisions involving other owners, use `playbooks/initiative.md`.

1. For a small implementation with no dependencies, use `playbooks/feature.md` directly. For a planning request alone, return the proposed change and its check without editing code.
2. Resolve open technical questions with the smallest experiment that distinguishes the alternatives. Use `playbooks/prototype.md` for competing approaches.
3. Write the plan as a file. Open with what changes, the units in the order they land, and which units wait for which. Then one section per unit, with boxes for what it depends on, the files it may touch, the one change it makes, and what a user sees afterwards. One unit is one change with its own evidence, per `principles/verifiable-units.md`. When the units are phases of one rewrite or migration, name the end state they move toward, per `principles/converge-on-the-target.md`.
4. Give each unit a concrete scenario, observable result and check that could fail. Flag changed interactions for final review. Continue authorized work while the remaining choices are reversible.
5. Check dependencies and identify the first unit that can start. Stop at the plan only for planning requests or unresolved blockers.

Hands over: the plan to `playbooks/deliver-units.md` when the user requested implementation and required product decisions are settled. Otherwise return the plan.

**Reply:** the plan path, the units with what each waits for, the units that need review, and what stays unproven.
