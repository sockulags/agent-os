# Getting started

Install Agent OS once for your host. Give each project a short, tested recipe for starting the app and checking a real outcome.

## Install directly

Use Node.js 18.18 or newer. Codex and Claude Code do not need to be installed to copy the files. To install for just one host, replace `both` with `codex` or `claude`.

```sh
npx @sockulags/agent-os@latest install --platform both --yes
npx @sockulags/agent-os@latest doctor
```

This installs Work for your user account, registers the hooks and syncs the managed [global policy](/guide/global-policy) block. Add `--no-policy` to leave global instructions alone. Use `--scope project` from the repository root for project-local skills and hooks. Add `--dry-run` to preview the operation.

Start a new session. In Codex, open `/hooks` and trust the three Agent OS hooks after installation and whenever they change. Check that your host enables `UserPromptSubmit`, `PreToolUse` and `Stop`.

## Prepare a project

Run [create-verify-skill](/skills/create-verify-skill) once from the project. Give the agent a user action it can perform with safe data.

```text
/create-verify-skill Start the store, place a test order and check its status as a buyer.
```

Inspect `.agent-os/verify/verify.md`. Confirm that a teammate can follow the steps and that no credentials appear. Commit it with the project. Recording video uses the separate [agent-video recorder](https://github.com/sockulags/video).

## Start work

Put the command first. Pick the spelling for your installation.

| Host | Set up verification | Start a task |
|---|---|---|
| Direct Claude Code | `/create-verify-skill` | `/work` |
| Claude plugin | `/agent-os-work:create-verify-skill` | `/agent-os-work:work` |
| Codex | `$create-verify-skill` | `$work` |

```text
/work Keep the order status after a reload. As a buyer I should still see “Paid”.
```

The agent checks the project and asks early about choices it cannot resolve. Follow [the work loop](/guide/the-work-loop) to see how the result gets tested.

## Update or switch

```sh
npx @sockulags/agent-os@latest update --platform both --yes
```

Use the original scope, host and installation method. If you have Classic, follow [Moving to Work](/guide/migration) first. A normal update preserves that install and asks you to choose the migration explicitly.

## Native plugins

Install your host CLI first. Use one installation method per host. For a native install run the matching command.

```sh
npx @sockulags/agent-os@latest install --platform claude --method plugin
npx @sockulags/agent-os@latest install --platform codex --method plugin
```

Check the host’s plugin list and restart. See [plugin manifests](/reference/plugin-manifests) for marketplace names. If the command is missing, see [troubleshooting](/guide/troubleshooting).
