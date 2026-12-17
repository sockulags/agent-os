# Plugin manifests

Both native hosts load the same Work directory, `plugins/agent-os-work`. Direct installations copy the skills and hook runtime without requiring a marketplace.

## Claude Code

The marketplace entry is `agent-os-work@agent-os-marketplace`. The following fields come from `.claude-plugin/plugin.json`.

```json
{
  "name": "agent-os-work",
  "version": "0.21.0",
  "homepage": "https://sockulags.github.io/agent-os/"
}
```

## Codex

The marketplace entry is `agent-os-work@agent-os`. The corresponding fields come from `.codex-plugin/plugin.json`.

```json
{
  "name": "agent-os-work",
  "version": "0.21.0",
  "skills": "./skills/",
  "homepage": "https://sockulags.github.io/agent-os/"
}
```

## Check a release

The manifests, npm package, navigation version and [changelog](/changelog) must agree. From the repository root run `node scripts/validate-agent-os.mjs`. See the [release routine](/reference/release).
