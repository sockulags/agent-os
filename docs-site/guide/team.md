---
description: Put the skills in a repository and keep firm rules where they are enforced.
---

# Sharing with your team

Install the skills in the repository and everyone gets them with the code, whichever agent they use.

```sh
npx @sockulags/agent-os@latest install --platform all --scope project --no-policy --yes
```

Commit the result.

| Folder | Read by |
|---|---|
| `.claude/skills` | Claude Code |
| `.agents/skills` | Codex and Antigravity |

Commit `.agent-os/` too. It holds [what the agents have learned](/guide/project-notes) about the project.

## Different agents, same notes

Someone fixes a bug with Codex on Monday and the trap is written down. On Tuesday a colleague changes the same file with Claude Code, and it reads that trap before it edits. The notes are plain Markdown, so people can read them as well.

## Rules that must always hold

Skills advise. They do not block anything, and Agent OS installs no hooks. Put firm rules where the whole team meets them.

| To stop | Use |
|---|---|
| Secrets in the history | Push protection in your Git host, or a secret scanner in CI |
| Changes to protected files | Code owners with required review |
| Broken builds and failing tests | Required checks before merge |
| Mistakes before a commit | A pre-commit hook in the repository |

Some of these need a paid plan for private repositories, so check what your host includes.
