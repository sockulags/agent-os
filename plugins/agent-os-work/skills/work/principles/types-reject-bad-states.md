# Types reject bad states

When: designing a type, reviewing a signature, or writing code in a typed language.

Make the compiler refuse impossible states, mixed-up values, and unhandled cases.

- Give two values their own types when they share a primitive but mean different things. Validate once, where the value is created.
- Treat external data as untyped until a parse function at the entry point returns the typed model.
- Handle every variant. Let the compiler tell you when a new one appears.
- When a schema file owns a shape, derive the type from it instead of writing a second copy.

The test: can you write a value of this type that the program must never hold?
