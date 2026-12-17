---
title: Plugin manifests
description: The Work, Core and Dev plugins and the shared npm installer.
---

# Plugin manifests

Both host marketplaces list three self-contained plugin roots at the same version.
The default is `agent-os-work`. For Classic, choose Core alone or install Core and Dev together.
Work keeps its hook scripts in the plugin root. A direct installation copies them into
`skills/work/scripts` so they travel with the managed skill.

```text
.claude-plugin/marketplace.json        Claude marketplace listing all three plugins
.agents/plugins/marketplace.json       Codex marketplace listing all three plugins
plugins/agent-os-work/
  .claude-plugin/plugin.json
  .codex-plugin/plugin.json
  hooks/hooks.json
  scripts/
  skills/
plugins/agent-os-core/
  .claude-plugin/plugin.json
  .codex-plugin/plugin.json
  skills/
plugins/agent-os-dev/
  .claude-plugin/plugin.json
  .codex-plugin/plugin.json
  hooks/hooks.json
  skills/
policy.md                              global policy source
package.json                           npm installer
```

## `plugins/<name>/.claude-plugin/plugin.json`

The Claude Code plugin manifests. The dev manifest looks like this, and the core manifest differs in
`name`, `description`, and `keywords`:

```json
{
  "name": "agent-os-dev",
  "description": "Agent OS development: shape plans, deliver against ground truth, review independently, and guard delivery with hooks. Requires agent-os-core.",
  "version": "0.20.0",
  "author": { "name": "Lucas Skog" },
  "homepage": "https://sockulags.github.io/agent-os/",
  "repository": "https://github.com/sockulags/agent-os",
  "keywords": ["workflow", "delivery", "code-review", "testing", "hooks", "skills"]
}
```

Claude discovers skills from each plugin's `skills/` directory by convention. The dev plugin's
`hooks/hooks.json` registers the quality-ratchet `Stop` hook and the `SessionStart` and `PreToolUse`
guard hooks; the core plugin has no hooks.

## `.claude-plugin/marketplace.json`

Makes the repository installable as a marketplace that lists both plugins:

```json
{
  "name": "agent-os-marketplace",
  "owner": { "name": "Agent OS Maintainers" },
  "plugins": [
    { "name": "agent-os-work", "source": "./plugins/agent-os-work", "description": "…" },
    { "name": "agent-os-core", "source": "./plugins/agent-os-core", "description": "…" },
    { "name": "agent-os-dev", "source": "./plugins/agent-os-dev", "description": "…" }
  ]
}
```

Before the split the marketplace listed one plugin, `agent-os`, from `./`. See
[Team setup](/guide/team-setup#move-from-the-single-agent-os-plugin) for the migration.

## `plugins/<name>/.codex-plugin/plugin.json`

The Codex plugin manifests. Each needs an explicit `skills` path, and carries the `interface` block
that Codex surfaces in its plugin UI, including `websiteURL`, which points at this documentation
site.

```json
{
  "name": "agent-os-core",
  "version": "0.20.0",
  "homepage": "https://sockulags.github.io/agent-os/",
  "repository": "https://github.com/sockulags/agent-os",
  "skills": "./skills/",
  "interface": {
    "displayName": "Agent OS Core",
    "shortDescription": "Intent, planning, and evidence disciplines",
    "longDescription": "…",
    "developerName": "Lucas Skog",
    "category": "Productivity",
    "websiteURL": "https://sockulags.github.io/agent-os/"
  }
}
```

`homepage` is the top-level pointer; `interface.websiteURL` is the one Codex renders next to the
plugin. Both point at the same place, so a user who finds a plugin through either surface lands on
these docs.

## `.agents/plugins/marketplace.json`

The Codex-side local marketplace:

```json
{
  "name": "agent-os",
  "interface": { "displayName": "Agent OS" },
  "plugins": [
    {
      "name": "agent-os-work",
      "source": { "source": "local", "path": "./plugins/agent-os-work" },
      "policy": { "installation": "AVAILABLE", "authentication": "ON_INSTALL" },
      "category": "Engineering"
    },
    {
      "name": "agent-os-core",
      "source": { "source": "local", "path": "./plugins/agent-os-core" },
      "policy": { "installation": "AVAILABLE", "authentication": "ON_INSTALL" },
      "category": "Productivity"
    },
    {
      "name": "agent-os-dev",
      "source": { "source": "local", "path": "./plugins/agent-os-dev" },
      "policy": { "installation": "AVAILABLE", "authentication": "ON_INSTALL" },
      "category": "Engineering"
    }
  ]
}
```

## `package.json`

The root npm manifest exposes the guided installer as the `agent-os` binary and packages all three plugin
roots with the policy source. Direct installation therefore needs neither a repository checkout nor
a host CLI. The plugin manifests remain available for users who explicitly choose native marketplace
installation.

~~~json
{
  "name": "@sockulags/agent-os",
  "version": "0.20.0",
  "type": "module",
  "bin": {
    "agent-os": "./cli/index.mjs"
  },
  "files": ["cli/", "plugins/", "policy.md"]
}
~~~

This makes `npx @sockulags/agent-os install` and `npx @sockulags/agent-os update` self-contained.
A direct install copies the skills of the selected packages side by side into one skill root. The
installer records its owned skill directories, the installed packages, and the managed hook
integration in `.agent-os-install.json`, updates only those directories and the exact Agent OS hook
entries, and preserves unrelated host skills and hook groups. Direct hook commands use an absolute
Node path and the runners copied into that host's managed skill root. The packaged native hooks keep
one logical source: Claude and Unix-like Codex use `CLAUDE_PLUGIN_ROOT`, while Windows Codex uses a
quote-free `commandWindows` with a UTF-16LE PowerShell `-EncodedCommand` payload that resolves
`$env:PLUGIN_ROOT`; Node and PowerShell on PATH are required for the native path.

### Installer details

The direct installer writes skills to `~/.claude/skills` and `~/.codex/skills` at user scope. OpenAI's
general Codex documentation now also lists `~/.agents/skills` for user-level authoring. Agent OS
keeps its existing managed user location for backward compatibility and will not move an
installation until both discovery and update behavior have been verified as one migration.

`.agent-os-install.json` records the owned skill directories. Schema 1 manifests remain readable;
new installs record the installed packages and the managed hook integration in schema 2. Malformed
or ambiguous managed hook configuration aborts the install before any skill or hook changes.

For development against a clone, Claude can run
`claude --plugin-dir plugins/agent-os-work`. Codex can register the
working copy with `codex plugin marketplace add /path/to/agent-os`. A local Codex marketplace is
already the source, so the updater skips the Git-only marketplace upgrade step and reinstalls the
plugin directly.

## Per-skill invocation gating

Manual invocation is expressed differently on each platform, and both files must exist for every
manual skill. Automatic skills carry neither gate; an automatic workflow may still be explicitly
named when the developer wants its documented mode.

Claude reads frontmatter in `SKILL.md`:

```yaml
---
name: shape-work
description: …
disable-model-invocation: true
---
```

Codex reads `plugins/<package>/skills/<name>/agents/openai.yaml`:

```yaml
policy:
  allow_implicit_invocation: false
```

A manual skill missing one of these is invocable by the model on that platform, which is exactly the
failure mode the [workflow non-invocation eval cases](/reference/evals) exist to catch.

## Version bumps

The version lives in the four plugin manifests and `package.json`. All five get bumped in the same
commit, together with the validated documentation copies; see the
[release routine](/reference/release).
