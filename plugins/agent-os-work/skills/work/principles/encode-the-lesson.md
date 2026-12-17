# Encode the lesson

When: you write the same instruction a second time, or the user corrects the same mistake again.

Turn the lesson into something that fails when it is ignored. Try these in order and take the first that works: a design that makes the mistake impossible, a type, a lint or check whose error names the fix, a test. Write a rule in a document last, because nothing fails when an agent skips it.

When the fix is structural, use only the structural fix and delete the instruction.

When the lesson needs judgment, make the instruction prominent and add an example of the mistake.

The test: what fails the next time someone makes this mistake?
