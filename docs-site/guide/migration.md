# Moving to Work

Version 0.21.0 ships one workflow. Existing Work users can [update normally](/guide/getting-started#update-or-switch). Classic users choose when to switch.

## Before you switch

Finish open runs with the version that started them. Back up customized skills and host settings. Keep your project verification file, evidence, intent files and issue history. The installer does not translate old plans or rewrite your repository policy.

```sh
npx @sockulags/agent-os@latest doctor --offline
```

## Migrate Classic

For a direct user installation on both hosts, preview the migration and then apply it. Match the original host and scope. For a local project install, include `--scope project` in that checkout.

```sh
npx @sockulags/agent-os@latest update --platform both --package work --dry-run
npx @sockulags/agent-os@latest update --platform both --package work --yes
```

Even with `--yes`, the installer requires `--package work` when it detects Classic. It replaces managed direct skills and hooks. Resolve name collisions before retrying. Add `--no-policy` to keep your global policy untouched.

For a native plugin add `--method plugin`. Check the host’s plugin list and remove any remaining Core or Dev entries. In Codex a cached plugin can still appear in diagnostics. Check which plugins are enabled before deleting anything.

If you need the old workflow, use [0.19.1](https://github.com/sockulags/agent-os/tree/v0.19.1) in a separate clean installation. The command below uses that frozen release.

```sh
npx @sockulags/agent-os@0.19.1 install --platform claude --yes
```

## Update project instructions

| Previous practice | With Work |
|---|---|
| Choose a planning skill by task size | Give the result and constraints. Add “plan only” to stop before edits. |
| Pick an intent or issue to deliver | Start `/work` with the issue or plan path and a check for success. |
| Review an older or outside change | Use `/check` or `$check` with the base and original request. |
| Run automatic quality hooks | Keep mandatory checks in CI or repository hooks. Work’s hooks operate within an active run. |
| Protect paths and scan commits | Review [guards.json](/reference/guards) and test your rules. |

Remove instructions to invoke retired commands. Keep decisions and business constraints. Work does not recreate Classic’s passive quality checks, frozen-file rules or test locks.

## Local beta installations

Stop passing the beta directory to Claude. Remove `agent-os-beta@agent-os-beta-local` from the Codex plugin manager. If you installed a trial directly, use the old checkout’s `experimental/agent-os-beta/scripts/install-codex.mjs <project> --remove` after saving local changes. Check for project hooks pointing at that directory.

## Check the result

Run `doctor --offline` again, start a new session, and trust the hooks in Codex. Try `$work Explain how this project starts. Change nothing.` Use the [matching command](/guide/getting-started#start-work) in Claude Code. Expect a single run and a read-only answer.
