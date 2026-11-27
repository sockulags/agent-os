# Redesign from the requirement

When: fitting a new requirement into code that was built without it.

Do not bolt the requirement on. Read every file it touches. Then ask what you would build if the requirement had been known on day one, and build toward that.

Carry the change through everything that refers to the old design: types, callers, tests, documents, examples. Plan the whole redesign first. Deliver it in small steps that each pass their check.

Stop and ask when the redesign changes a public interface, adds a dependency, or changes what the product does.

The test: would a reader who never saw the old code guess that this requirement arrived late?
