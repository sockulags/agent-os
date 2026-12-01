# Shape

Produces the units a piece of work is built in. Each unit is a work order someone can build from with only the unit and the repository.

1. Start from one unit. Split only for a concrete reason: a result that is useful or testable alone, a different owner, a separate migration, or a risk that needs its own proof. A layer, a file, or a commit is not a reason.
2. Keep the schema, the interface, the screen, the error handling, and the check with the behavior they support.
3. Read the code each unit changes before you write it.
4. Write each unit with these fields. Write `none` only where that is true.
   - Outcome. What a person or a caller can observe when the unit is done.
   - Boundaries. What the builder would plausibly cross, and which unit owns it.
   - Change surface. The modules and interfaces the unit changes. Name seams, not every file.
   - Target shape. How the code is organized afterwards, decided per `principles/redesign-from-the-requirement.md`, and what the unit removes on the way. Write `extend as is` with the reason when the design already fits.
   - Acceptance. One line per check, as a condition, an action, and a result.
   - Check. The commands to run and the cases they must show.
   - Depends on. What the unit uses from each unit before it.
   - Decisions. Only the ones a builder could get wrong, one line each.
   - Risks. Three at most, each with what to do.
5. Match the length to the unit. A one-line change gets one-line fields. A unit past about 4,000 characters is too broad or retells the plan. Cut it or split it. A unit whose change one reviewer could not read as one is too large as well. Split it.
6. Read each unit as a builder who has only that unit. Add what they would have to guess. Remove what would not change what they build or check.
7. Check the set. The whole outcome is covered, each unit adds something, and each dependency is real.
8. Put the units where the work lives: `plan.md` for an initiative, the reply for anything else. Create tracker issues only when the user said to in this conversation.

Write no code and no step list. A choice the builder can reverse stays with the builder.

Returns: the units in the order they can start, what each one waits for, and the first unit that is free to build.
