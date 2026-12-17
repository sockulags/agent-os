# Model the domain

When: writing stateful logic, or when code branches often or repeats one assumption across files.

Put the domain in a data structure instead of spreading it over conditionals. Use a state machine instead of several booleans, a typed model instead of loose parameters, a table or registry instead of the same branch in many files.

The right structure makes a wrong state impossible to write and removes branches. Do not force it. Keep plain code when the shape is clear, local, and unlikely to grow. Distrust a structure that adds a layer and removes nothing.

The test: did this change add one more branch to a chain, or a second flag that must stay in step with the first?
