# Subtract before you add

When: sequencing an addition, a refactor, or a rewrite.

Remove first, then build. Delete dead code, validators that guard nothing, wrappers with one caller, and references to things that no longer exist. Build on what is left.

Design for the usage you can observe, not for cases nobody has hit. Add no parser, guard, or option the requirement does not ask for. When a file has nothing left to say, delete it instead of leaving a stub.

Land the removal as its own commit before the addition, so each can be checked alone.

The test: is the code you are building on smaller than it was before you started?
