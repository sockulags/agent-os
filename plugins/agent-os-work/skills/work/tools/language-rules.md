# Language rules

Produces code that follows the rules of its language as this package states them. Read this before you write or review a file in a language it covers.

Read `principles/types-reject-bad-states.md` and `principles/guard-at-the-boundary.md` first. The project's own lint and policy win where they say something else.

## TypeScript

1. Model variants as a union with a literal `kind` field. Do not use a bag of optional fields.
2. Build the type so the bad value cannot be written: `[T, ...T[]]` for a list that is never empty, a start and a duration for a range.
3. Keep the loose type while every operation on it is total. Tighten it where the loose type forces `!`, a cast, or a throw for a case that "cannot happen".
4. Data from outside is `unknown`. Parse it once where it enters, into a named type, with the schema library the repository already uses. Infer the type from the schema.
5. No `as` before validation. Use `satisfies` to check a value without widening it.
6. Narrow in this order: a switch on the discriminant, `in`, `typeof` or `instanceof`, a type guard, and a cast last.
7. A type guard checks what its name claims. Name it `isX` or `hasX`.
8. End a switch over a union with `const _exhaustive: never = x` so a new variant fails the compile.
9. Give a primitive that must not be mixed up a brand, and create the brand only in a guard that verifies it.
10. Derive a type with `Pick`, `Omit`, `Parameters`, `ReturnType`, or `typeof` before you declare a new one.
11. Pass an object when a function takes more than two arguments of the same type.
12. Do not mock what you can run. Check a screen in a running build.

## Other languages

This package has no rules for other languages yet. Follow the project's lint, its formatter, and the nearest well-kept file. When you write the same language rule into a brief a second time, add a section here with `playbooks/authoring-a-skill.md`.

Returns: the code, and one line for each rule you broke on purpose with the reason.
