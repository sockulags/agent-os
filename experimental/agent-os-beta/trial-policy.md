# Switching to the beta for a test period

During the test, the regular Agent OS plugins are off and one policy written for journeys is on. Every step here changes the user's own files, so the user makes each change or says yes to it.

## Switch on

1. Turn the two regular plugins off. In `~/.claude/settings.json` for every project, or in a project's `.claude/settings.local.json` for one project:

```json
{
  "enabledPlugins": {
    "agent-os-core@agent-os-marketplace": false,
    "agent-os-dev@agent-os-marketplace": false
  }
}
```

2. Replace the managed Agent OS block in `~/.claude/CLAUDE.md` and in `~/.codex/AGENTS.md` with the text of `policy.md` in this folder. Keep a copy of the old block. Keep the section with the user's own working preferences as it is.
3. In each project that takes part, rewrite its own policy file for journeys. Remove each line that names a regular skill, a route, or a claim on a tracker item. Keep the project's commands, conventions, and traps.
4. Start Claude Code with `claude --plugin-dir <this folder>`. For Codex, run `node scripts/install-codex.mjs <project>` and trust the hooks in `/hooks`.

## What changes for the user

- No skill starts by itself. The regular plugins' automatic skills and their three hooks are off.
- The beta's hook acts only in a session where the user typed the beta's command. It scans for no secrets.
- A run leaves one line in `~/.agent-os/runs.jsonl` on the user's machine. The line holds the project's folder name and the names of the beta's own files. It holds no file content and no prompt text.

## Switch back

1. Remove the two lines from `enabledPlugins`.
2. Put the old block back, or run the Agent OS installer. The installer writes the managed block again and overwrites what stands there.
3. For Codex, run `node scripts/install-codex.mjs <project> --remove`.

The installer overwrites the managed block on every install. After an update of the regular package during the test period, step 2 under "Switch on" has to be done again.
