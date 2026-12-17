# Global policy

The installer can keep a shared set of working instructions in `~/.codex/AGENTS.md` and `~/.claude/CLAUDE.md` for the hosts you select.

## What changes

Agent OS adds or replaces the versioned block between `<!-- BEGIN AGENT OS -->` and `<!-- END AGENT OS -->`. Keep personal notes outside the block. The installer refuses malformed or duplicated markers. Save a copy and repair the marker pair before retrying.

```sh
npx @sockulags/agent-os@latest update --platform codex --policy --yes
```

Use `--no-policy` to leave the files alone, including when installing project-local skills. Run `doctor` to check for drift.

## How instructions fit together

The [distributed policy](https://github.com/sockulags/agent-os/blob/main/policy.md) prioritizes the current request, then the [project policy](/guide/project-policy), then the active Work run and finally shared defaults. Host permissions still apply.

Use [personal-mode](/skills/personal-mode) for individual working preferences. Keep shared safety and delivery rules in the project.
