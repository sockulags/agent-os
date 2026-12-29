---
name: draw-flow
description: Draws how code, data or a user flow fits together, traced from the actual code. Use when asked for a diagram, or when a change crosses several parts and its order or dependencies are hard to follow in text. Not for screen layouts or charts of numbers.
---

# Draw a flow

1. Decide the one question the picture answers, such as what happens when an order is saved or what breaks if a column changes.
2. Trace it in the code. Every box and arrow needs a source. Draw guesses as dashed lines and say what would confirm them.
3. Use a Mermaid diagram, or the format the project already uses. Keep it to about twelve boxes. Split it when it needs more.
4. For a planned change, show before and after, and mark what is added, changed and removed.

Check that the diagram renders. Follow it with a sentence on what it shows and links to the files behind the important steps. Save it in the repository only when asked or when the plan lives there.
