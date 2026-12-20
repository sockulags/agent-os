# Teamwork

Open this folder in a file-capable agent and write **Starta**. The agent
helps you set up private notes, create or join a team folder and take
selected guidance into a code project. No installer, server or hooks.

From your own clone of Agent OS, open `plugins/teamwork/` as the workspace.
In a shared checkout, copy just this folder to a private location first.
If the host skips project instructions, say **Read AGENTS.md and start
Teamwork**. The agent responds in your language. Try a local example first.

> Starta med en fiktiv demo. Jag är utvecklare i Plattform. Vi ansvarar
> för orderexport. Skapa ett lokalt teamutkast och visa vad som kan delas.

## What to open next time

| Folder | Intended audience | Try saying |
| --- | --- | --- |
| This folder | You | “Visa läget” or “Fortsätt” |
| `lokalt/team/` after new team setup | Your team | “Spara en observation om export som ett nytt bidrag” |
| A connected code project | Everyone with repo access | “Vem ansvarar för export och vad gäller?” |

Your profile in `lokalt/JAG.md`, personal notes in `lokalt/eget/` and
outgoing drafts in `lokalt/ut/` stay in your working copy. Git ignores
`lokalt/`. Ignore rules provide neither access control nor backup.
Share only the reviewed team folder internally. Use your existing storage
permissions and version history. See [the workflow](docs/teamwork.md)
for joining, sharing across teams and updating a code project.

## Optional native skill

This checkout-only plugin contains one [manual skill](skills/teamwork/SKILL.md).
Opening this folder works without registering it. If you already load local
plugins, use `$teamwork` in Codex or `/teamwork:teamwork` in Claude Code.
Gemini CLI uses the folder instructions. The Agent OS installer, npm package,
marketplaces and Work commands are unchanged.
