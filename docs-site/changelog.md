---
title: Changelog
description: What changed in each agent-os release, in plain terms.
---

# Changelog

One entry per release: what changed, and what it means for how you work. Full commit-level history
lives on [GitHub](https://github.com/sockulags/agent-os/commits/main).

## 0.22.0 — Fewer, shorter skills

One plugin named `agent-os` replaces Work, Core and Dev.

::: warning Read before you update
Hooks, run logs and evidence storage are gone, including the check for protected paths and staged secrets.
[Move the checks you rely on](/guide/migration) to CI or a repository hook. The installer warns before it removes them.
:::

- **Seven skills cover the work.** They plan, build, protect existing code, verify, find recurring bugs, sketch screens and
  draw flows. The agent can choose [every one of them](/skills) on its own.
- **Names describe the task.** Codex lists skills by name only, so the name has to be enough.
- **Your repository holds the knowledge.** The agent keeps [two small files](/guide/project-notes) current while it works.
- **The history becomes useful.** `find-recurring-bugs` finds [repeated fixes and bugs that came with new features](/guide/recurring-bugs).
- **Antigravity is supported.** Install with `--platform antigravity` or `all`.
- **The documentation is new.** It has a guide to [old code](/guide/old-code), one for [teams](/guide/team) and an
  [installer reference](/reference/installer).

## 0.21.0 — One workflow

- Work is the only package. Existing Classic installations require an [explicit migration](/guide/migration).
  The previous standalone installer remains available at 0.19.1.
- Active runs can honor protected paths and staged secret checks.
  Outside Work, keep mandatory checks in your own repository hooks or CI.
- Before dispatching work, the lead checks dependencies and existing ownership. Linked units still
  get an integrated review. Bug fixes preserve a regression check when practical.
- Explore the [interactive work loop](/), delegation, review
  and evidence retention.

## 0.20.0 — Work becomes the default

- Start new installations with `/work` in Claude Code or `$work` in Codex. Give the goal and
  the agent chooses the steps. Ten standalone commands cover review, learning and setup.
- Work checks evidence against the current request and records independent review for consequential
  changes. Use `check` for an existing diff. Manage retained run evidence with `storage`, `cleanup` and `pin`.
- Direct updates keep the installed workflow. Switch to Work
  with `--package work`. The Classic pair remains available via `--package all`, Core via `--package core`.
- Native plugin installs and updates default to `agent-os-work`. Select Classic explicitly to retain it.

## 0.19.1 — 2026-11-26

Fixes for updating a plugin installation and for verifying a release. No skill changed.

- **Claude plugin update:** `npx @sockulags/agent-os update --method plugin` ran
  `claude plugin install`, which leaves an already installed plugin at its old version. It now runs
  `claude plugin update` after the install, so the plugins move to the new version. If you updated a
  Claude plugin installation to 0.19.0 with the installer, run the update again or check the result
  with `npx @sockulags/agent-os@latest doctor`.
- **Release verification:** the publish workflow waits up to fifteen minutes for the npm registry to
  serve a new version, instead of three. `verify-release.mjs` names the GitHub repository
  explicitly, so a `GH_HOST` that points at another host no longer breaks it, and it runs from Git
  Bash on Windows.

## 0.19.0 — 2026-11-26

Agents decide how the touched code should be organized before they change it, instead of extending
whatever pattern is already there. Until now planning settled the product, delivery asked for the
smallest change that reuses what exists, and `scope-guard` sorted every rewrite as adjacent work, so
a pattern that had stopped fitting was repeated with each new change.

- **Target shape in every unit:** `shape-work` writes a `Target shape` field that names the
  structure the code should have as if the requirement had been there from the start, and what the
  unit removes on the way: the old path and its callers, tests that protect only the replaced
  implementation, and comments that explain a workaround. `extend as is` with a reason is a valid
  answer. Units shaped before this release have no such field; delivery then makes the decision
  itself.
- **Shape decision without a unit:** `quality-ratchet` makes the same decision before the first
  edit, removes what the change makes dead before it adds, and moves callers in the same change.
  `deliver-work` builds the smallest complete implementation of that shape. `scope-guard` counts the
  reshape of the touched code and its callers as required work, unless it changes a public
  interface, adds a dependency, or reaches further.
- **Comments that explain the project's own code go:** in the code a change touches, the agent
  deletes comments that explain why code is odd, what it works around, or that it must not be
  changed, narration, commented-out code, and suppressions of correctness rules, and fixes what each
  points at. When the fix reaches beyond the touched code, the comment still goes and the rest is
  reported as an open item. License headers, public contract documentation, issue links, stylistic
  suppressions, and notes on behavior an external dependency forces stay.
- **Existing tests are judged too:** `proportional-testing` rewrites or deletes a test in a touched
  file that passes when the behavior breaks or fails when only the internals change, and names each
  deleted test in the report. A test locked by `lock-test` is left alone.
- **Review:** `check-work` and the `REVIEW.md` template treat an old path left beside its
  replacement, a target shape not reached with no reason, and an explaining comment as Should fix
  findings. An existing `REVIEW.md` keeps its old text until you update it.
- **Lessons at the strongest level:** `record-lesson` offers a lesson as a structural change, then a
  type, lint rule, hook, or validator, then a test, and as policy prose last. Each policy line ends
  with what enforces it, or `prose only`.

## 0.18.0 — 2026-11-23

Tests are treated as code to maintain, not only as evidence for a change. In one project the agents'
test suite had grown almost as large as the product code, with about six test cases added for every
one removed.

- **Evidence or lasting guard:** `proportional-testing` commits a test only when it protects
  observable behavior that no existing test, type, or lint rule already covers, and survives a
  behavior-preserving refactor, so it mocks none of the project's own modules. Other checks run as
  evidence and stay out of the suite. A touched test file is left no worse: cases for one rule merge
  into a table-driven test named by that rule, and redundant assertions go.
- **Review counts unneeded tests:** the `REVIEW.md` template and `check-work` treat a new test that
  duplicates an existing one, asserts internal calls, or copies shared setup as a Should fix finding,
  next to changed behavior that nothing protects. An existing `REVIEW.md` keeps its old text until
  you update it.
- **Verification and diagnosis:** `verify-before-done` reports a missing strongest check as a gap
  instead of covering it with more unit tests. `diagnose-before-fix` puts the reproducing case into
  the existing test for the same rule and tidies the rest of that file after `unlock-test`.
- **Acceptance is behavior, not test count:** specs and delivery units name where acceptance
  examples are proven, such as one table-driven test, an end-to-end step, or an observation.
- **quality-ratchet:** a touched test file is part of the surface the ratchet improves, and a new
  advisory `project-mock` signal reports a new `vi.mock` or `jest.mock` of a project module. List it
  in `blockSignals` to block on it.

## 0.17.1 — 2026-11-18

`npx @sockulags/agent-os` works on macOS and Linux. Since 0.9.0 the CLI exited without output or
changes when it was started through npm's `node_modules/.bin/agent-os` symlink, which is how `npx`
and a global install run it there, so `install`, `update`, `doctor`, and even `--version` did
nothing. The CLI now compares real file paths when it decides whether it was started directly, and
a test runs it through a symlink.

## 0.17.0 — 2026-11-18

The everyday release: smaller work lives in tracker issues instead of intent and spec files, every
piece of work follows a route that says where it stands, and the documentation starts from the
situation you are in.

- **Issues instead of files:** `shape-work` turns work without an intent into tracker issues and
  writes no `intent.md`, `spec.md`, or `plan.md`. Invoking it allows it to create those new issues;
  any other tracker write still needs a `## Tracker mandate`, and with no writable tracker the issue
  texts come back in the reply. `capture-intent` and `plan-work` write files only for an initiative,
  work that several pull requests deliver and whose product decisions someone other than the
  requester must agree to, or when you ask for files. `deliver-work`, `dispatch-next`, `check-work`,
  and `batch-work` treat an issue without an intent as the whole contract, claimed by a draft pull
  request that links it.
- **Routes and the workflow file:** `init-agent-os` writes `.agent-os/workflow.md` with the route
  for each kind of work, the tracker, where information goes, and finishing tasks such as a
  changelog entry or a wiki summary after an initiative. The default routes give every kind of work
  an issue before delivery, including a bug with a known fix. In a project with a workflow file and a
  writable tracker, `deliver-work` stops for a missing issue unless you say to skip it; elsewhere it
  recommends `shape-work` and continues.
- **Route lines and the Next step preference:** every workflow ends with a line that names the kind
  of work, the steps done and left, and the command that continues it. `init-agent-os global` asks a
  new `Next step:` preference: `ask` (the default), `continue`, or `recommend`. With `continue`,
  planning goes on into `shape-work` and creates its issues without asking first.
- **Finish a whole intent:** a request to finish an intent now covers shaping its plan and
  delivering every unit in dependency order on one branch and one pull request, then verifying and
  reviewing the whole result. It stops on an open screen, on work that is only blocked, or on a
  finding that needs a product decision, and resumes from the `Intent-Unit` lines.
- **Design as a recommendation:** `plan-work` recommends `design-work` and asks once when to sketch,
  and a `When` entry in the policy's `## Design` section sets the default. A screen can be left to
  delivery, which blocks nothing. A person who explicitly hands open interface decisions to the agent
  gets them recorded as `Decided: (delegated)` and listed for review.
- **Easier to find your way:** a new Where to start page matches your
  situation to a skill, and a glossary explains the terms. The agent may suggest a
  matching manual skill once, in one sentence, and then does what you asked; it still never starts
  one by itself. Installer internals moved from the guides to the reference pages, the outdated
  diagrams are replaced, and the [deliver-work](https://github.com/sockulags/agent-os/blob/v0.20.0/docs-site/skills/deliver-work.md) page opens with the ways to
  invoke it.
- **`doctor` checks the repository:** inside a repository that `init-agent-os` set up, `doctor`
  warns when `.agent-os/workflow.md` is missing, has no routes, or is not pointed to by the project
  policy. These are warnings and do not change the exit code.
- **A shorter policy:** the managed global policy block goes from about 9,200 to 7,000 characters.
  Rules a skill already carries now point to that skill. The policy and guard texts also say what
  the code does: `record-lesson` is automatic, and a protected path asks in Claude Code and blocks in
  Codex.

**Migration.** Run `npx @sockulags/agent-os@latest update`, then `init-agent-os global` to set the
`Next step:` preference and refresh the policy block, and `init-agent-os` in each repository to get
`.agent-os/workflow.md`. A repository that is not set up again keeps working: the default routes
apply and `deliver-work` only recommends an issue. Existing intent and spec files stay valid.

## 0.16.0 — 2026-11-08

The core and dev release: Agent OS splits into two plugins, carries decisions in versioned intent
files, and enforces its most important rules with hooks.

- **A setup that asks how you work** — `init-agent-os` now asks a short working agreement on a first
  run, and on a later run shows what is set and asks what you want to change, writing only that.
  `init-agent-os global` also keeps your personal preferences, and the installer names the setup
  command as the next step.
- **Self-contained delivery units** — `shape-work` now writes each unit as a work order someone can
  start from alone: the code to extend, acceptance written out with spec citations, and what it
  consumes from each dependency, in about 4,000 characters. `lint-intents` warns about a ready unit
  that lacks a field, only points at the spec for acceptance, or runs past 5,000 characters. A
  `deliver-work` run on a tracker issue now reads the spec too.
- **Two packages** — `agent-os-core` holds intent, planning, explanation, scope, evidence, and lesson
  skills for any agent work; `agent-os-dev` holds delivery, review, testing, simplification, setup,
  and the hooks, and requires core. The installer takes `--package core|all`, and a core-only install
  gets no hooks and the global policy without its new `## Development workflows` section.
- **Intent files** — `capture-intent` (formerly `understand-work`) writes `intents/<id>/intent.md`,
  `plan-work` writes `spec.md` with a plain-language summary, and `shape-work` writes `plan.md` with
  stable unit keys. `rev` and `built_on` mark a spec or plan as stale when its source changes. See
  [Intent, spec, and plan files](https://github.com/sockulags/agent-os/blob/v0.20.0/docs-site/reference/intents.md).
- **Claims through pull requests** — `deliver-work` claims a unit with a draft pull request carrying
  `Intent-Unit: <intent-id>/<unit-key>`, and `dispatch-next` reads status from pull requests, so
  parallel deliveries never conflict in `plan.md`.
- **Guard hooks** — new `SessionStart` and `PreToolUse` hooks read `.agent-os/guards.json`: session
  context, protected paths, frozen accepted intents and specs during delivery, locked failing tests
  (`guards.mjs lock-test`), and a secret scan on commit. The delivery ground truth is a required check
  in `.agent-os/quality.json`, enforced by the existing quality-ratchet Stop gate. See
  Guard hooks.
- **Review in CI** — `check-work ci` reviews a pull request headless against `REVIEW.md` and the spec.
  `init-agent-os` writes `REVIEW.md`, `guards.json`, `quality.json`, and the `lint-intents` and
  `agent-review` workflows, and proposes a `CODEOWNERS` entry.
- **`lint-intents`** — `npx @sockulags/agent-os lint-intents` checks intent folders, frontmatter,
  revisions, staleness, and unit lines, and with `--base` fails an accepted file changed without a
  higher `rev`.
- **Merged skills** — `simplifier`, `simplifier-review`, and `simplifier-audit` are now `simplify`
  with review, audit, and apply modes. `notice-lesson` is part of `record-lesson`, which is now
  automatic. `explain-work` also shortens over-long explanations. `writing-skills` moved to the
  repository as a maintainer-only skill.
- **Design as a planned step** — the spec template has a required `## Interface` section that lists
  every new or changed screen per role, or says `None`. A plan whose interface changes is ready only
  when each screen has a decision, backed by a sketch wherever the project can show one. The new
  manual `design-work` skill sketches the screens in the medium the project sets up: standalone HTML,
  a component workshop, images, or anything else the policy describes. A bundled script renders
  sketches to PNG with a browser already on the machine, and `lint-intents` warns about an interface
  surface with no decision or owner and a sketch others cannot reach. `shape-work` no longer sketches: it
  links the Interface section and returns open interface questions to `design-work`, and
  `deliver-work` stops at a screen whose decision is still open. The Frontend mockups reference page
  is replaced by the [design-work](https://github.com/sockulags/agent-os/blob/v0.20.0/docs-site/skills/design-work.md) page.

**Migration.** Direct installs update as usual with `npx @sockulags/agent-os@latest update`, which
removes the retired skills and adds the guard hooks. Plugin users replace `agent-os` with
`agent-os-core` and `agent-os-dev`; `doctor` reports the old plugin with the exact commands, and the
[team setup guide](https://github.com/sockulags/agent-os/blob/v0.20.0/docs-site/guide/team-setup.md) lists them. Claude plugin
invocations change from `/agent-os:<skill>` to `/agent-os-core:<skill>` or `/agent-os-dev:<skill>`.

## 0.15.0 — 2026-09-12

The plan-work release: replace separate planning entry points with one adaptive planner that owns a
coherent mission from outcome through coverage, decisions, feasibility, and verification.

- **Coherent delivery units and epics** — shape-work now turns a settled mission into independently
  deliverable units or an explicit epic contract with shared acceptance, dependencies, aggregate
  verification, and ownership.
- **Continuation, tracker, and scope boundaries** — approved authority continues across workflow
  boundaries without repeating settled decisions; tracker maintenance remains mandate-bound, and
  scope handling pauses only affected branches while independent authorized work continues.
- **Executable behavior contracts** — behavior fixtures and scorecards make planning depth,
  continuation, tracker non-mutation, epic readiness, and aggregate completion observable and
  testable.

## 0.14.0 — 2026-09-06

The project-controls release: quality-ratchet can run explicit repository-owned quality commands
and reuse successful static evidence only when its declared inputs remain unchanged.

- **Repository-owned controls** — configure existing architecture, lint, type, or test commands in
  `.agent-os/quality.json`; Agent OS does not install or infer analyzers.
- **Explicit delivery gates** — controls remain advisory by default, while project-selected required
  checks block on failures, unavailable tools, and timeouts.
- **Conservative evidence reuse** — opt-in static caching fingerprints repository state, declared
  tool inputs, configuration, runtime, executable, and environment before reusing a pass.
- **Auditable policy changes** — changed quality policy must be restored or acknowledged with a
  task-grounded reason before checks continue.
- **Exception deltas** — new type escapes, lint suppressions, and skipped or focused tests are
  reported relative to the entry state and gate only when the project explicitly requires them.

## 0.13.1 — 2026-09-06

Public release verification now installs the exact npm package into a temporary isolated prefix and
invokes its installed CLI directly through Node, avoiding npm 11's silent `npm exec` no-op.

## 0.13.0 — 2026-09-06

The proportional-delivery release: make implementation structure, review, continuation, prototyping,
and validation decisions explicit and evidence-calibrated.

- **Structure and contract ownership** — guidance before implementation across TypeScript/Zod, React,
  and Java, keeping contracts and ownership explicit.
- **Review and continuation** — evidence-calibrated findings, targeted re-review, and next-action
  recommendations; sequential continuation only under existing explicit authority, with batch-work
  still opt-in.
- **Prototype decisions** — bounded prototype and experiment guidance for deciding when to learn
  before committing to implementation.
- **Cross-boundary verification** — proportional testing across boundaries and clarified quality-ratchet
  evidence limits.

## 0.12.1 — 2026-08-27

Public release verification now uses explicit npm package and command selection, compatible with
npm 11.

## 0.12.0 — 2026-08-27

The check-work release: review completed work independently without confusing review, testing, or
delivery authority.

- **New workflow `check-work`** — triggers for diffs, commits, branches, pull requests, and
  completed implementations, while excluding test-only, status-only, initial-design, and
  repository-wide audit requests.
- **Report and fix modes** — report mode is read-only; fix mode applies only supported in-scope
  findings, verifies the result, and obtains targeted independent re-review.
- **Findings-first contract** — findings include priority, exact location, evidence and impact, and
  required change, with explicit `APPROVED`, `CHANGES_REQUESTED`, or `BLOCKED` outcomes.

## 0.11.0 — 2026-08-07

The proportional-testing release: protect changed behavior without turning every small fix into a
large test-generation exercise.

- **New discipline `proportional-testing`** — inspects existing coverage and requires a realistic,
  previously unprotected regression before adding another test.
- **Behavior-first test selection** — prefers existing and table-driven tests, observable contracts,
  and the cheapest test level that provides sufficient confidence.
- **Focused bug-fix loop** — establishes one reproducing regression check when practical, then runs
  relevant affected tests instead of generating unrelated cases.
- **Delivery integration** — `deliver-work` applies proportional testing during implementation while
  preserving every required repository, CI, and release check.

## 0.10.0 — 2026-08-06

The simplification release: remove unnecessary solutions without turning readable code into code
golf.

- **New workflow `simplifier`** — reduces code, dependencies, abstractions, and solution layers
  while preserving required behavior, readability, safety boundaries, and useful tests.
- **New workflow `simplifier-audit`** — scans a repository for high-confidence simplification
  opportunities without applying changes.
- **New discipline `simplifier-review`** — reviews the current diff for unnecessary complexity and
  is now part of `deliver-work` before a candidate is frozen.
- **New reference skill `list-skills`** — reports the installed Agent OS skills and their invocation
  boundaries without depending on a hardcoded inventory.
- **Codex experiment documentation** — records the tested custom-instruction setup, mutation and
  rollback procedure, observed results, and remaining limitations.

## 0.9.1 — 2026-08-02

The portable-installer correction: the npm CLI now owns skill installation instead of requiring
Codex or Claude Code to install themselves.

- **Direct by default** — installs the packaged skills into the selected user or project skill
  directories with no host CLI requirement.
- **Managed updates** — an Agent OS manifest records exactly which skill directories the installer
  owns; updates replace those directories and preserve unrelated skills.
- **Portable policy sync** — Node now applies the managed policy block on every supported platform,
  with malformed-marker preflight before any mutation.
- **Native plugin option** — `--method plugin` retains marketplace installation when explicitly
  selected and skips Git refresh for local Codex marketplaces.

## 0.9.0 — 2026-08-02

The guided installer release: agent-os can now be installed and refreshed through npm without a
repository checkout.

- **New npm CLI** — `npx @sockulags/agent-os install` guides Codex and Claude Code setup, including Claude
  install scope and optional shared-policy synchronization.
- **Updates** — `npx @sockulags/agent-os update` refreshes the selected host plugin and can resync the shared
  policy; explicit flags support repeatable automation.
- **Validation** — the package manifest, CLI tests, package contents, plugin manifests, and
  documentation version copies are checked together.

## 0.8.0 — 2026-07-31

The planning-entry release: agent-os gained an entry point for work whose outcome is not yet clear.

- **Earlier planning entry** — from a vague desire, through questioning, to a plain-language
  summary that could guide the next planning step. The historical entry continued into decision
  mapping or shaping, carrying the summary as a `## TLDR` at the top of the artifact it created.
- **New workflows `understand-work` and `explain-work`** — the questioning loop and the
  plain-language gate as standalone skills, composable by the planning entry and invocable on their own
  against any decision, plan, diff, or pull request.
- **New discipline `notice-lesson`** — a developer interruption or correction is treated as a
  misunderstanding signal: named in one sentence, course-corrected, and offered to `record-lesson`
  when the lesson is durable. It never edits policy itself.
- **New workflow `record-lesson`** — records one durable lesson at the narrowest level where it
  holds: the repo's project policy, or the global `policy.md` behind the managed blocks.
- **Policy:** one continuation exception — a workflow may continue into the workflow its exit
  contract names once the developer approves that exit.
- **Docs:** verified Codex install commands (`codex plugin marketplace add`, `codex plugin add`),
  this changelog, a troubleshooting page, a landing-page session
  transcript, transcripts on more skill pages, and a planning prologue in the worked example.
- **Validation:** documentation prose may no longer hardcode skill counts — a validator check with
  a red case replaces the reminder that failed.

## 0.7.0 — 2026-07-31

Delivery-ready issues. Shape-work must materialize implementation-ready issues before a branch
counts as delivery-ready; the ready frontier belongs to the developer, and issue count never
selects an execution workflow.

## 0.6.2 — 2026-07-30

Independent review gate in deliver-work: one adversarial reviewer by default for material change, a
precisely qualified small-fix exception, and a hard stop before mutation when the host exposes no
real reviewer launch tool.

## 0.6.1 — 2026-07-30

Evidence-backed documentation: session transcripts on discipline pages and honest eval reporting
that excludes unmeasurable cases from the denominator instead of hiding them.

## 0.6.0 — 2026-07-30

Contract-driven workflows. Approval checkpoints and receipt ceremony were removed; authority now
follows the request, and workflows are governed by outcome, boundaries, and ground truth.

## 0.5.0 — 2026-07-29

Batch orchestration: the `batch-work` workflow with a coordinator-owned manifest, hash-based
definition-drift detection behind a deterministic script, isolated worker worktrees, and aggregate
verification that worker-local checks can never substitute for.

## 0.4.x — 2026-07-28 → 2026-07-29

Chart-to-shape handoffs with stable identity and idempotent retries (0.4.0–0.4.1), prototype
evidence records, and the structural validator with its red-case suite (0.4.2).

## 0.3.0 — 2026-07-28

The earlier decision-map workflow — broad efforts became parallel graphs of evidence-backed decision
tickets — and this documentation site.

## 0.2.0 — 2026-07-22

Initial public release: the workflow and discipline skill set shared between Claude Code and Codex,
dual plugin manifests, and the managed global policy block.
