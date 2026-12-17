# Commands outside a run

A tool in this list has a command of its own. The user starts it with no run open. Each command is a thin skill in `skills/<name>/SKILL.md` that points at the tool file, so the method stands in one place.

No run is open when a command starts, so the hook is silent. The list in `SKILL.md` of what is never done without the user's word still holds.

| Command | Tool file |
|---|---|
| `how` | `tools/how.md` |
| `why` | `tools/why.md` |
| `teach` | `tools/teach.md` |
| `check` | `tools/check.md` |
| `recall` | `tools/recall.md` |
| `catch-up` | `tools/catch-up.md` |
| `sharpen` | `tools/sharpen.md` |
| `reframe` | `tools/reframe.md` |
| `personal-mode` | `tools/personal-mode.md` |
| `create-verify-skill` | `tools/create-verify-skill.md` |

An agent inside a run never uses these commands. It reads the tool file by path.
