# Getting started

Use Node.js 18.18 or newer. Codex and Claude Code do not need to be installed to copy the skills.

```sh
npx @sockulags/agent-os@latest install --platform both --yes
npx @sockulags/agent-os@latest doctor
```

`both` means Claude Code and Codex. Use `claude`, `codex`, `antigravity` or `all` for another choice. The command also adds a short block to your global instructions. Add `--no-policy` to skip it, and `--dry-run` to see the steps first.

| Host | Your skills | Project skills |
|---|---|---|
| Claude Code | `~/.claude/skills` | `.claude/skills` |
| Codex | `~/.codex/skills` | `.agents/skills` |
| Antigravity | `~/.gemini/config/skills` | `.agents/skills` |

Use `--scope project` in a repository to share the skills with a team.

## Use it

Start a new session and write what you want.

```text
Plan how to let support export the filtered tickets.
Fix the wrong total in the monthly report.
Which bugs do we keep fixing in this repository?
```

You can also name a skill, with `/build-or-fix` in Claude Code and Antigravity or `$build-or-fix` in Codex. The Claude plugin spells it `/agent-os:build-or-fix`.
