# Formal verification

Produces one verified property of the code where a defect costs the most and tests reach the least, and a file in the project that lets the next agent rerun the check.

A test checks the cases someone wrote. This checks every case in a stated scope: every order of steps in a model, or every input up to a bound.

1. Choose the target from the code. A good target is a promise the code makes, where a break harms users and tests rarely reach the breaking case: concurrency, retries, a state machine, a parser. Start from the area the user named when they named one.
2. Let the question choose the tool. Whether events can happen in a bad order suits a model checker over a small model. Whether the code behaves for every input suits a verifier that runs on the code. When no verifier fits the language, test the real code with generated inputs and say so. Adding the tool is a new dependency. Ask first.
3. State the property and the harm of a break in one plain sentence each.
4. Build the model or the harness from the code. Each part points at code a reviewer can open. One step in the model is one indivisible step in the code. Names come from the repository.
5. Show the check failing. Break the code the way the property guards against and confirm the check catches it. Then drop the break. A check that has never failed proves nothing.
6. When the current code breaks the property, report it with the counterexample as steps in the code's words. Do not weaken the property until it passes. Do not change product code unless the user asked.
7. Write `.agent-os/verify/formal/<area>.md` in the project: the property, the files and functions it covers, the bounds and what is assumed, the one command that runs it, how to tell a defect from a wrong model, and the commit where the model was last confirmed against the code.
8. Follow that file once as the next agent would, on a scratch break. It must catch the break.

A pass covers the model or the bound. It does not cover the whole system. Say what is left out. `maintain-formal-verification.md` brings the check back in line after the code changes.

Returns: the property, the tool and why, the bounds, what the check found in plain words, the command, and what it does not cover.
