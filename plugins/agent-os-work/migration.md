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

From a checkout of main run `node cli/index.mjs update --platform both --package work --yes`.
Choose the original scope and platform. For npm 0.20.0 or later, substitute
`npx @sockulags/agent-os@latest` for `node cli/index.mjs`. For native installations add
`--method plugin` and remove any remaining Core or Dev plugin in the host.

Work runs only when invoked. Classic automatic disciplines and passive quality hooks are
available with `--package all`. Review repository instructions referring to those skills before switching.
To return to Classic use the same update command with `--package all` or `--package core`.

## Verify the switch

Run `node cli/index.mjs doctor --offline`, start a fresh session and trust the three hooks
in Codex via `/hooks`. Try `$work Explain how this project starts. Change nothing.`
In Claude Code use `/work` for direct installs or `/agent-os-work:work` for the native plugin.
Check that only one run opens. Run `create-verify-skill` if the project needs verification instructions.
