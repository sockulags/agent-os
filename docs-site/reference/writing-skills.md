# Writing skills

A skill gives the user a distinct command. If the behavior belongs inside a Work run, consider a playbook or tool first.

## Start with a failure

Read the repository’s [writing guide](https://github.com/sockulags/agent-os/blob/main/.agents/skills/writing-skills/SKILL.md) before changing a skill or an evaluation case. Capture a prompt that currently fails, the observed behavior and what should change. Include a nearby case where the agent should leave things alone.

## Keep the contract together

Edit `plugins/agent-os-work/skills/<name>/SKILL.md` and its host metadata. Keep manual invocation consistent across both hosts. Update the matching documentation page, [skills table](/skills/), README and evaluation cases in the same change.

## Verify the change

Exercise the failing case again. Check the neighboring case and compare artifacts or tool calls. Run the [repository checks](/reference/release) and inspect the built page. Record limitations separately from passing results.
