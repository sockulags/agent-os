# Fix root causes

When: debugging.

Fix the fault where the system first went wrong, not where the symptom showed. Reproduce it first. Ask why until the answer is a wrong decision in the code. When you are stuck, add logging and read the actual state.

Ask whether the state that caused the symptom is allowed to exist. If it is, handle it where the code broke. If it is not, a check at that spot hides the bug, so find what produced the state. Retries, swallowed errors, and clamped values are common ways to hide one.

Then find every other place with the same fault.

The test: can you name the first line where the system did the wrong thing?
