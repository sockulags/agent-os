# Playbooks

Each playbook has one of three states. `built` means the file exists and has run a real task. `written` means the file exists and has not run a real task yet. `planned` means the file does not exist.

The entry's own table in `SKILL.md` lists the playbooks a goal is matched against. Add a row there when a playbook becomes `built`.

| Playbook | Group | State | Based on |
|---|---|---|---|
| investigation | understand | built | pstack investigation |
| runtime-forensics | understand | written | pstack |
| trace-forensics | understand | written | pstack |
| session-pickup | understand | written | pstack |
| bug-fix | build | written | pstack |
| feature | build | built | pstack |
| refactoring | build | written | pstack |
| prototype | build | written | pstack |
| perf-issue | build | written | pstack |
| hillclimb | build | written | pstack |
| visual-parity | build | written | pstack |
| initiative | build | written | agent-os capture-intent, plan-work, shape-work |
| authoring-a-skill | build | written | pstack |
| eval | build | written | pstack |
| evidence-and-pr | deliver | written | new, cursor-team-kit verify-this |
| tend-pipeline | deliver | written, shaped by one Tekton pipeline read through read-only tools | new |
| land | deliver | written, starts only on the user's yes to merge | new |
| autonomous-run | long runs | written | pstack |
| pause-safely | long runs | written | pstack |
| multi-unit-plan | long runs | written | pstack multi-phase plan |
| figure-it-out | long runs | written | pstack |
