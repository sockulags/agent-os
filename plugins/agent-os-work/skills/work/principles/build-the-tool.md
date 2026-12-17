# Build the tool

When: any work that is not trivial, including edits, migrations, analyses, and checks.

Build the thing that does the work or proves it: a script, a codemod, a generator, a check that can be rerun. Skip it only for a couple of obvious edits.

Do the first unit by hand. Then build the tool and prove it by running it on that unit. Make it safe to run twice. Keep it small. It is a script, not a framework.

When you fan work out to subagents, write the recipe and the check as one file they read and cannot edit.

The test: is there a file in the diff that a reviewer can rerun to get the same result?
