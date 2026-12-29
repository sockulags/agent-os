---
description: How the agent changes code whose history and dependents nobody fully knows.
---

# Working in old code

Much of the code at work was written in a hurry by someone who has left. A small change can break something nobody remembers. `protect-existing-code` makes the agent assume the odd parts may have a reason.

## An example

> Remove the special case for customer 4711. It looks like a mistake.

```js
if (order.customer === 4711) total = Math.round(total)
```

It does look like one. Before touching it, the agent finds out three things.

1. **Why it is there.** It reads the history of the line and any linked issue. When the reason is a guess, it says so.
2. **Who depends on it.** A search for the name is not enough. Database columns, reports, exports, scheduled jobs, configuration, other systems and names built from strings can all hide a dependent.
3. **What it does today.** It records the behavior with a test, or saves the output when a test is not practical.

Then you get an answer you can act on, such as “that customer’s system rejects decimals, so removing this would stop their invoices”.

## During the change

- Behavior that looks wrong is reported, never corrected silently.
- Cleanup goes in its own commit, apart from changed behavior.
- A nearby pattern is copied only when it is a good one.
- If the context cannot be found, the agent makes the smallest safe change and says what is unknown.

## Better over time

Each change may leave one lasting improvement in the code it already touches: a test, a clearer name, a removed duplicate or a written reason. It has to be safe, and the recorded behavior has to prove it.

Larger rebuilding is suggested, never started. What the agent learned the hard way goes into [traps.md](/guide/project-notes#traps-md), so the next change starts with more context than this one did.
