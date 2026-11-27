# Minimize reader load

When: reviewing or shaping code that is hard to trace.

A reader pays for two things: the layers between a question and its answer, and the state they must hold in their head. Cut both.

Inline layers that only forward: a wrapper with one caller, an adapter with one implementation, a method that passes its arguments on. Shrink where state lives: return a value instead of mutating, use a local instead of a field, derive instead of keeping two copies in step. State an invariant once, where the data enters.

The test: can a new reader say where a value comes from and what can change it within thirty seconds?
