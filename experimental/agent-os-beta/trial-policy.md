# Trial policy

Paste the block below into the `CLAUDE.md` of a repository that tries the beta. Remove it when the trial ends.

A project policy outranks the global Agent OS policy. This block says which global rules the beta replaces during a run that the user started with the beta's command.

```markdown
## Agent OS beta trial

- `/agent-os-beta:work` in Claude Code, or `$work` in Codex, is the workflow for this repository during the trial.
- Inside a run the user started with that command, its `SKILL.md` replaces these global Agent OS rules: never self-invoke a manual skill, end with a route line, follow the `Next step:` preference, and sort discoveries with scope-guard.
- These global rules still hold: no merge, deploy, tracker write, or message without the user saying so, evidence before claims, no AI attribution in commits, and the plain-voice rules.
- Outside such a run, nothing changes.
```

## What the user turns off

The beta and the installed Agent OS plugins should not both act in one run. In the trial repository's `.claude/settings.json`, disable the two installed plugins:

```json
{
  "enabledPlugins": {
    "agent-os-core@agent-os-marketplace": false,
    "agent-os-dev@agent-os-marketplace": false
  }
}
```

That stops the automatic skills and the three hooks in that repository only. The beta has its own hook, described in `README.md`. It holds a run to its start steps and its report. It scans for no secrets, so no secret scan runs during the trial.
