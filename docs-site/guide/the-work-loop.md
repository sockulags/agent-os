---
title: The work loop
description: Carry a need from intent through spec, plan, delivery, review, and lesson, with ceremony that follows the size of the work.
---

# The work loop

## Work (default)

1. Send `/work` or `$work` and describe the result. Add a check if you have one.
2. The agent reads project instructions and available evidence, then identifies the first step.
   It asks about missing decisions that affect the outcome.
3. The agent registers a check it can observe and chooses the right amount of planning and delegation.
   A request for an explanation or plan ends there.
4. For implementation, the agent exercises the result and gets independent review where needed.
   A change in the goal, scope or check requires fresh evidence for the affected work.
5. Inspect `.agent-os/evidence/<run>/summary.md` for the outcome and unverified steps.
   See the [evidence controls](https://github.com/sockulags/agent-os/blob/main/plugins/agent-os-work/README.md#manage-local-evidence)
   for retention, pinning and cleanup.

## Classic work loop

The rest of this page covers the optional `--package all` workflow.

Enter at the lowest step that still has unresolved work, and leave out the steps a small change does
not need.

```mermaid
flowchart LR
    I["Intent<br>capture-intent"] --> S["Spec<br>plan-work"]
    S -.->|"when wanted"| D["Sketches<br>design-work"]
    D -.-> S
    S --> P["Plan<br>shape-work"]
    S -->|"one unit is enough"| W
    P --> W["Delivery<br>deliver-work or batch-work"]
    W --> R["Review<br>check-work"]
    R --> L["Lesson<br>record-lesson"]
    F(["A bug or a clear small task"]) --> W
```

Each box is a step you can enter directly. A bug or a clear task starts at delivery and skips the
files; a large initiative passes every step. [Where to start](/guide/where-to-start) helps you pick
the entry point from your situation.

## The steps

| Step | Skill | File | Who approves |
|---|---|---|---|
| Intent | `capture-intent` | `intents/<id>/intent.md` | the product owner merges the pull request |
| Spec | `plan-work` | `intents/<id>/spec.md` | product owner and tech lead merge |
| Design, when the developer wants it | `design-work` | sketches in the project's chosen medium, the spec's `## Interface` section | merged with the spec |
| Plan | `shape-work` | `intents/<id>/plan.md`, or tracker issues | tech lead, or no extra gate for a small plan |
| Deliver | `deliver-work`, `batch-work` | code, tests, a draft pull request per unit | the developer steers |
| Review | `check-work`, `simplify` | `REVIEW.md`, the pull request review | a person approves the pull request |
| Lesson | `record-lesson` | the project policy | the developer agrees to each lesson |

The files belong to initiatives only. Smaller work skips them, as the next section shows. Each file
is versioned in Git and changes only through a pull request. A spec names the intent
revision it answers, and a plan names the spec revision, so a changed intent marks everything built
on it as stale until it is reconsidered. See [Intent, spec, and plan files](/reference/intents).

## Ceremony follows size

| Work | Route | Record |
|---|---|---|
| A bug with a known fix | shape (one issue), deliver | one issue and its pull request |
| A small change, or a bug whose fix holds a choice | plan, shape, deliver | issues and pull requests |
| A feature | plan when anything is unclear, shape, deliver | issues and pull requests |
| An initiative: several pull requests and decisions someone else must agree to | every step, then the finishing tasks | intent, spec, and plan files |

These are the default routes. Every one gives the work an issue before delivery, so each change can
be traced from the tracker to its pull request. A project can change them in its
[workflow file](/reference/workflow-file), which also lists the tasks that finish an initiative,
such as a changelog entry or a wiki summary. Every workflow ends with a route line that says which
steps are done and which command continues the work.

Below an initiative, `capture-intent` and `plan-work` report their result instead of writing a
file, and `shape-work` puts it into the issues. `plan-work` asks once whether to create the issues
right away, so the decisions reach the tracker before the session ends. You or the project policy can ask for files on smaller work too.

Use `capture-intent` when a need is new or still moving. Use `plan-work` when behavior, decisions, or
ground truth need settling; it chooses its own depth, from a small outcome contract to a decision map
with canonical tickets. Use `shape-work` to write coherent delivery units. Use `deliver-work` for one
ready unit or an explicitly authorized set. Use `batch-work` only when the developer explicitly
chooses integrated execution of several ready units. `explain-work` writes the plain-language summary
at the top of the spec, and shortens any explanation that says too much.

For a diff, commit, branch, pull request, or completed implementation, `check-work` independently
reviews the candidate against the spec and `REVIEW.md`. It reports findings by default for an
implicit “review this” request; “review and fix this” authorizes its fix mode; `check-work ci` runs
headless on every pull request in the `agent-review` workflow. `simplify` reviews a diff, audits a
repository, or removes unnecessary code when asked.

Each workflow inherits the same authority rule: the request governs what happens. Planning requests
produce planning artifacts. Execution requests may mutate repository files in scope. Delivery stops
at the requested or policy-defined boundary.

## Underneath: disciplines and hooks

The automatic disciplines run in every session, and agent-os-dev pairs the important ones with
[guard hooks](/reference/guards):

- `scope-guard` classifies discoveries against the mandate; an accepted spec is part of the
  boundary, and the guard hook blocks edits to it during delivery;
- `diagnose-before-fix` establishes a supported cause and commits the failing test first; the guard
  hook keeps that test locked until the fix passes;
- `quality-ratchet` decides the shape the touched code should have before the first edit, instead of
  repeating the existing pattern, removes comments that explain the project's own code, and records
  exact entry and candidate evidence; its Stop hook blocks a turn that ends with a stale check or a
  failed required check from `.agent-os/quality.json`;
- `verify-before-done` matches completion claims to fresh evidence;
- `proportional-testing` picks the smallest test set that still guards the change, and rewrites or
  deletes existing tests in touched files that do not protect behavior;
- `record-lesson` treats corrections as misunderstanding signals and offers to keep the durable
  ones, as structure, a check, or a test before policy prose.

Status is never written into the files during delivery. A draft pull request with
`Intent-Unit: <intent-id>/<unit-key>` claims a unit, so several people can deliver units of the same
plan in parallel without conflicts.

## Worked example: filtered CSV export

This example runs as an initiative, because the product owner must agree to what large customers
get. Without that need, the same work would start at `shape-work` and end as three tracker issues
with no files.

The journey begins before the request exists:

> Reports feel useless for our big customers and I don't know what to do about it.

### 1. capture-intent writes the intent

`capture-intent` questions out the need: the pain is not seeing the data but taking it along, since
customers paste screenshots into slides today. It writes `intents/2026-11-csv-export/intent.md` with
`rev: 1` and opens a pull request that the product owner merges.

### 2. plan-work writes the spec

`plan-work` checks the real report flows. Three questions are owned and evidenced independently, so
it uses a small decision map:

| Ticket | Question | Evidence | Decision |
|---|---|---|---|
| EXP-1 | What is exported? | Current filter model and support requests | CSV of the active filtered result |
| EXP-2 | Who may export? | Existing report authorization tests | Reuse report-view permission |
| EXP-3 | What counts as large? | Production row-count sample | Synchronous through 10,000 rows; larger exports are out of scope |

The result is `spec.md` built on `intent@1`. Its summary, written by `explain-work`, reads:

> Large customers can already find the numbers they need, but the only way to take them along is a
> screenshot. This work gives them a proper way to take a filtered result with them. It will not
> change what they can see, only what they can carry away.

### 3. shape-work writes the plan

```markdown
## Units

- [U1] Export endpoint with authorization
- [U2] Download action with loading and error states
- [U3] End-to-end download check — depends on U1, U2
```

Each unit has its own section that a worker can start from alone: outcome, boundaries, the code to
extend, acceptance written out with its spec citations, and ground truth
such as an API contract test, a rendered download flow, and an unauthorized request test.
**Ground truth** is the observation that can decide the claim. “The build passes” is not ground truth
for a browser download.

### 4. deliver-work claims and delivers

Two developers take U1 and U2 at the same time. Each `deliver-work` run opens a draft pull request
with `Intent-Unit: 2026-11-csv-export/U1` or `/U2`, so `dispatch-next` shows both as claimed. The
ground truth runs as a required check in `.agent-os/quality.json`:

```text
Command: npm test -- report-export
Exit: 0
Result: API, authorization, and CSV encoding cases pass.
```

If the developer explicitly asks for it, `batch-work` can run U1 and U2 in isolated workspaces
instead and integrate them before U3.

### 5. check-work reviews the pull request

The `agent-review` workflow runs `check-work ci` against `REVIEW.md` and the spec, and a person
approves. The pull request that delivers U3 also sets the intent and plan to `done`. Merge and
deployment remain outside the request unless the project policy includes them.

### 6. The intent changes

Halfway through, the product owner adds Excel. The intent gets `rev: 2` and a decision log line.
`lint-intents` and the SessionStart hook now report the spec as stale, and delivery from it stops
until `plan-work` writes spec revision 2 built on `intent@2`.
