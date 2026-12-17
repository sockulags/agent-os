# What is Agent OS?

Agent OS adds Work to Claude Code and Codex. The host supplies the model, tools and permissions. You supply a goal. Work gives the agent a method for deciding what to do next and how to show the result.

## What you see

Start with a [command](/guide/where-to-start). A small question can end in a sourced explanation. A change usually ends with evidence you can inspect. A request to review reports findings first. Outside a run, the Work hooks stay idle.

## What the agent uses

- **Principles** guide choices such as asking for a decision or making a reversible assumption.
- **Playbooks** describe stages such as diagnosing a failure, delivering units and reviewing the combined change.
- **Tools** provide reusable methods for specific jobs, such as comparing a diff or capturing a screen.
- **Hooks** check the parts the host exposes, including run registration, edits and evidence at the end.

A hook can check that a record exists. Read the actual observation before trusting the conclusion. Explore [the work loop](/guide/the-work-loop) or [install Work](/guide/getting-started).
