# Playbooks

A playbook is one stage in a journey. The entry picks the journey and the stage the goal starts at. Each playbook ends with a `Hands over:` line that names the next stage, or says that nothing follows.

Each playbook has one of two states. `built` means the file exists and has run a real task. `written` means the file exists and has not run a real task yet.

| Playbook | Journey | State | Based on |
|---|---|---|---|
| investigation | something new | built | pstack investigation |
| runtime-forensics | it is slow or broken | written | pstack |
| trace-forensics | it is slow or broken | written | pstack |
| session-pickup | the work is interrupted | written | pstack |
| bug-fix | it is slow or broken | written | pstack |
| feature | something new | built | pstack |
| refactoring | the code should be cleaner | written | pstack |
| prototype | something new | written | pstack |
| perf-issue | it is slow or broken | written | pstack |
| hillclimb | it is slow or broken | written | pstack |
| visual-parity | the code should be cleaner | written | pstack |
| initiative | the work is large | built | agent-os capture-intent, plan-work, shape-work |
| multi-unit-plan | the work is large | written | pstack multi-phase plan |
| deliver-units | the work is large | written, new in the rebuild | new |
| authoring-a-skill | the beta changes | written | pstack |
| eval | the beta changes | written | pstack |
| evidence-and-pr | shared exit | written | new, cursor-team-kit verify-this |
| tend-pipeline | shared exit | written, shaped by one Tekton pipeline read through read-only tools | new |
| land | shared exit | written, starts only on the user's yes to merge | new |
| autonomous-run | way to run a journey | written | pstack |
| pause-safely | the work is interrupted | written | pstack |
| figure-it-out | way to run a journey | written | pstack |
| guide | fits any journey | written | new |

The seven journeys and their stages, in order:

1. It is slow. `runtime-forensics` or `trace-forensics` when the cause is unknown, then `perf-issue`, then `hillclimb` when the target needs many attempts.
2. It is broken. `runtime-forensics` or `trace-forensics` when the cause is unknown, then `bug-fix`.
3. Something new. `investigation`, then `prototype` when a choice is open, then `feature`.
4. The work is large. `initiative` or `multi-unit-plan`, then `deliver-units`.
5. The code should be cleaner. `refactoring`, then `visual-parity` when the change touches a screen.
6. The work is interrupted. `pause-safely`, then `session-pickup`.
7. The beta changes. `authoring-a-skill`, then `eval` when the file changes one that already works.

Every stage that changes code ends with `evidence-and-pr`. After the push it is followed by `tend-pipeline`, and on the user's word to merge by `land`. `autonomous-run` and `figure-it-out` are not journeys. Each one wraps a journey. `guide` fits any journey: it runs when the user asks for a guide, when a change touches something a guide describes, and before the exit of `deliver-units`.
