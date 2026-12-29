---
name: plan-change
description: Plans a change before any code is written. Use when asked for a plan, or when a request is large, unclear or risky enough that building straight away would mean guessing. Not for a small, clear change.
---

# Plan a change

The result is a plan someone can build from without inventing product decisions. Change no product code.

1. Read the project rules and the code involved. Answer from the repository whatever it can answer. When existing code will change, use `protect-existing-code` to find what depends on it.
2. Ask only what changes the result for the user. Recommend an answer and say what the other choice would mean.
3. Write down the outcome, what is left out, what could break, the decisions with their reasons, and how the finished result will be proven. When something is replaced, say what is kept, moved and removed.
4. Split the work only into parts that can be delivered and checked on their own, in dependency order. Create issues only when asked, and follow [writing.md](../build-or-fix/writing.md) when you draft one.

Use `sketch-screen` when a screen is easier to decide by looking, and `draw-flow` when a flow is easier to follow as a picture.

Keep the plan as short as the work allows. Put it where the project keeps plans, otherwise in the reply. If the request includes building, continue with `build-or-fix`. Otherwise stop here.
