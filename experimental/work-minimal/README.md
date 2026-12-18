# Work Minimal

An experimental, standalone command for an agent that can already plan, implement and test. Give it the desired outcome, relevant constraints and any decisive check. It uses project instructions and asks for consequential decisions it cannot resolve from the project.

[Read the complete skill](skills/work-minimal/SKILL.md) · [Django blind test](benchmark/README.md) · [Ten-sentence comparison](benchmark/ten.txt)

## Try it in an isolated project

From this checkout, set the path to a project where you want to try the command. The example uses a temporary project. Use either host's directory.

```sh
project=$(mktemp -d)
skills="$project/.agents/skills"
# For Claude Code, use skills="$project/.claude/skills" instead.
mkdir -p "$skills"
mkdir "$skills/work-minimal" && cp -R experimental/work-minimal/skills/work-minimal/. "$skills/work-minimal/"
```

Start a fresh session in that project. In Codex invoke `$work-minimal`. In Claude Code invoke `/work-minimal`.

```text
$work-minimal Let editors find a category by name. Preserve the active selection and verify keyboard use.
```

Use the project's tested verification guide where available. To prepare it with full Agent OS, run `create-verify-skill` once before handing out the task. This folder does not change the default `work` command, install global policy or ship in the npm package.

## Limits

This skill expresses expectations in prose. It has no Work run state, guard hooks, mandatory evidence validation, automatic cleanup or resume protocol. Keep required protections in your host and CI. If project policy requires the full Work runtime, use it.

The ten shorter sentences in the comparison are a fixed experimental input. The standalone command runs the complete Minimal prompt, condition C.

## Check the experiment

From the repository root, run `node --test experimental/work-minimal/benchmark/validate.test.mjs`. The [invocation cases](benchmark/cases.md) describe scope and boundaries.
