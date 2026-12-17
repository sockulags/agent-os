# Switch to Work

Finish or close active runs in the version that opened them. Keep a copy of custom settings.
Use one installation method and one workflow per host. Leave existing project verification files,
evidence and personal preferences in place.

## From the local beta

- For a Claude session started with `--plugin-dir`, close it and stop passing the experimental directory.
- For a Codex marketplace trial, remove `agent-os-beta@agent-os-beta-local` in the plugin manager.
- If you installed a trial directly into a project, use the **old beta checkout** to run
  `node experimental/agent-os-beta/scripts/install-codex.mjs <project> --remove`. Inspect any edits
  to the trial skills first. The trial used a separate ownership marker. The stable installer will
  leave unrecognized skills alone.
- Check project hook files for references to the retired directory. Remove just those entries.
  A project copy can shadow a user install.

## From Classic

Version 0.21.0 ships only Work. Run `npx @sockulags/agent-os@latest doctor --offline` first.
Match the original platform, scope and method. Preview and apply a direct user migration with the
following commands.

```sh
npx @sockulags/agent-os@latest update --platform both --package work --dry-run
npx @sockulags/agent-os@latest update --platform both --package work --yes
```

Even with `--yes`, Classic requires `--package work`. Use `--method plugin` for native installs and
check the host plugin list for remaining Core or Dev entries. Remove those before starting Work.
The installer does not translate project policies or old intent files. Keep useful decisions and
replace outdated command references. Read the [migration guide](https://sockulags.github.io/agent-os/guide/migration)
for examples. Use `@sockulags/agent-os@0.19.1` in a clean installation to keep using Classic.

Work honors `protectedPaths` and `secretScan` in `.agent-os/guards.json` during active runs. Keep
mandatory quality checks in your own CI or repository hooks.

## Verify the switch

Run `npx @sockulags/agent-os@latest doctor --offline`, start a fresh session and trust the three hooks
in Codex via `/hooks`. Try `$work Explain how this project starts. Change nothing.`
In Claude Code use `/work` for direct installs or `/agent-os-work:work` for the native plugin.
Check that only one run opens. Run `create-verify-skill` if the project needs verification instructions.
