#!/usr/bin/env node
// Hook for the beta. It holds a run to the steps that test runs skipped, and it records what a run did.
//
// UserPromptSubmit: a prompt that starts with the beta's command opens a run for the session. The reply
//                   context lists the runs that are still open in the project and says when a review is due.
// PreToolUse:       an edit is refused until the run has begun. A run begins, and each later stage opens, with
//                   `node <plugin>/scripts/gate.mjs begin --journey <name> --stage <playbook> --run <short-name>`.
//                   Include --check with the observable result on the first begin. Older runs use the task list.
// Stop:             a changed run needs a current report and a review result. While
//                   `deliver-units` still has units left, the run log must be newer than the last commit instead.
//                   A subagent or a command still working in the background lets the turn end.
//                   After two refusals the turn may end, with a message to the user.
//
// The run's state is `.agent-os/evidence/<run>/run.json` in the main worktree, so a new session can resume it.
// A change is an edit tool call, or a difference in the git working tree of a worktree the run worked in.
// A worktree is the run's when a hook call ran in it, an edit landed in it, or a shell line named it.
// When a run ends, one line goes to `~/.agent-os/runs.jsonl`. `gate.mjs close --run <short-name>` ends a run from any shell
// after its session went away.
// Claude Code and Codex both call this script and both read the same replies. A Codex payload carries turn_id.
//
// A gate command the hook could not read waits in a file beside the session's state, named by the session's id,
// so no other session takes it.
//
// A session with no open run is never touched. A prompt that names the command inside its text is told that the
// beta did not start.
import { decisionPath, restore, snapshot, userDecision } from './user-decisions.mjs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { check, principlesNamed, unansweredPrinciples } from './evidence-report.mjs'
import { EVIDENCE, PLAN_PATHS, git, mainTop, real, slash, strayEvidence, treeOf, treeStamp, treesAdded, treesNamed, untouched, worktrees } from './run-folder.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const playbooks = path.join(root, 'skills', 'work', 'playbooks')
const script = path.join(root, 'scripts', 'gate.mjs')
const COMMAND = /^[/$](agent-os-beta:)?work\b/
const CODEX_MENTION = /^\[\$(?:agent-os-beta:)?work\]\((?:<([^>\r\n]+)>|([^()\r\n]+))\)(?=\s|$)/
function startsRun(prompt) {
  const text = prompt.trim()
  if (COMMAND.test(text)) return true
  const mention = text.match(CODEX_MENTION)
  return Boolean(mention && /(?:^|[\\/])skills[\\/]work[\\/]SKILL\.md$/i.test(mention[1] ?? mention[2]))
}
const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit', 'apply_patch'])
const SHELL_TOOLS = new Set(['Bash', 'PowerShell', 'shell', 'exec_command', 'local_shell'])
const SUBAGENT_TOOLS = new Set(['Agent', 'Task'])
const roleOf = (input) => String(input?.prompt ?? '').match(/workers[\\/]+(reader|builder|verifier|reviewer|judge)\.md/)?.[1] ?? input?.subagent_type ?? 'default'
function roleModels() {
  const text = fs.readFileSync(path.join(root, 'skills', 'work', 'roles.md'), 'utf8')
  return Object.fromEntries([...text.matchAll(/^\| (\w+) \|.*\| `(\w+)`/gm)].map((row) => [row[1], row[2]]))
}
// A builder's brief names at least one principle file that exists, by path, since a rule reaches a subagent only through
// its brief. The hook cannot tell which step the brief serves, so the refusal lists what the open stage's playbook names.
function builderBrief(call, state, home) {
  const named = [...String(call?.prompt ?? '').matchAll(/principles[\\/]+([a-z0-9-]+)\.md/g)].map((match) => match[1])
  if (named.some((name) => fs.existsSync(path.join(root, 'skills', 'work', 'principles', `${name}.md`)))) return allow()
  const stage = state.run ? readJson(runFile(home, state.run))?.stage : null
  const fromStage = stage ? [...principlesNamed([`playbooks/${stage}.md`]).keys()] : []
  const listed = fromStage.length ? ` playbooks/${stage}.md names ${fromStage.join(', ')}.` : ''
  return deny(`A builder's brief names, by path, each principle file the step it serves points at, and this brief names none. A builder reads only what its brief names.${listed} Name the ones that fit the task as <folder>/principles/<name>.md, and principles/data-shape-first.md, which workers/builder.md asks of every builder.`)
}
const isTaskTool = (name) => /^(TaskCreate|TaskUpdate|TodoWrite)$/.test(name ?? '') || /update_plan$/.test(name ?? '')
const STOP_BLOCK_LIMIT = 2
// A gate command nobody picked up is dropped after this long.
const PENDING_KEPT_MS = 10 * 60 * 1000
// A background command that never reported back stops counting as work in progress after this long.
const BACKGROUND_KEPT_MS = 60 * 60 * 1000
const REVIEW_AFTER = 5

export const JOURNEYS = {
  'it-is-slow': ['runtime-forensics', 'trace-forensics', 'perf-issue', 'hillclimb'],
  'it-is-broken': ['runtime-forensics', 'trace-forensics', 'bug-fix'],
  'something-new': ['investigation', 'prototype', 'feature'],
  'the-work-is-large': ['initiative', 'multi-unit-plan', 'deliver-units'],
  'cleaner-code': ['refactoring', 'visual-parity'],
  'the-work-is-interrupted': ['pause-safely', 'session-pickup'],
  'the-beta-changes': ['authoring-a-skill', 'eval'],
}
// These fit any journey: the two ways to run one, the shared exit, and the guide a journey leaves behind.
const WAYS_TO_RUN = ['autonomous-run', 'figure-it-out', 'evidence-and-pr', 'tend-pipeline', 'land', 'guide']
// A stage where the state before the change is the proof.
const BASELINE_STAGES = new Set(['bug-fix', 'perf-issue', 'hillclimb', 'refactoring', 'visual-parity'])
// A stage that delivers several units. The report is asked for after the last one.
const UNIT_STAGES = new Set(['deliver-units'])

const stateDir = () => process.env.AGENT_OS_BETA_STATE ?? path.join(os.tmpdir(), 'agent-os-beta')
const logFile = () => process.env.AGENT_OS_BETA_LOG ?? path.join(os.homedir(), '.agent-os', 'runs.jsonl')
const stateFile = (session) => path.join(stateDir(), `${String(session).replace(/[^\w-]/g, '_')}.json`)
const readRaw = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}
const readJson = (file) => {
  const value = readRaw(file)
  if (path.basename(file) !== 'run.json' || path.basename(path.dirname(path.dirname(file))) !== 'evidence') return value
  return restore(value, readRaw(decisionPath(stateDir(), file)))
}
const readState = (session) => readJson(stateFile(session))
// Hook calls of one session run side by side. A whole file swapped in at once is never read half written.
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const draft = `${file}.${process.pid}.tmp`
  fs.writeFileSync(draft, JSON.stringify(value, null, 1))
  try {
    fs.renameSync(draft, file)
  } catch {
    fs.writeFileSync(file, JSON.stringify(value, null, 1))
    fs.rmSync(draft, { force: true })
  }
}
const writeState = (session, state) => writeJson(stateFile(session), state)

const allow = () => ({})
const deny = (reason) => ({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: `[agent-os-beta] ${reason}` } })

const HOW_TO_BEGIN = `Read the playbook file for the stage, then run: node "${script}" begin --journey <name> --stage <playbook> --run <short-name> --check "<observable result>". Add --baseline <path under ${EVIDENCE}> for a stage that needs one.`
const TASK_LIST_FIRST =
  'Start a new run with --check "<observable result>". For an older run use the task list before continuing, or --no-task-list "<why>" if unavailable.'

function commandText(input) {
  const command = input?.command ?? input?.cmd
  if (Array.isArray(command)) return command.join(' ')
  return typeof command === 'string' ? command : ''
}

// Files an edit call targets. A Claude tool carries a path. Codex apply_patch carries patch headers.
export function editedPaths(input) {
  const paths = ['file_path', 'path', 'notebook_path'].map((key) => input?.[key]).filter((value) => typeof value === 'string' && value)
  for (const text of [input?.patch, input?.input, commandText(input)]) {
    if (typeof text !== 'string' || !text.includes('*** Begin Patch')) continue
    for (const match of text.matchAll(/^\*\*\* (?:Add|Update|Delete) File: (.+)$|^\*\*\* Move to: (.+)$/gm)) paths.push((match[1] ?? match[2]).trim())
  }
  return [...new Set(paths)]
}

// A bare value ends at a space or a shell separator.
function option(command, name) {
  const match = command.match(new RegExp(`(?:^|\\s)--${name}(?=[=\\s]|$)(?:[= ]+(?:"([^"]*)"|'([^']*)'|([^\\s;&|-][^\\s;&|]*)))?`))
  if (!match) return null
  return { raw: match[0], value: match[1] ?? match[2] ?? match[3] ?? true }
}
const flag = (command, name) => option(command, name)?.value ?? null

// Reads a gate command from a shell line. Returns null for any other command.
export function parseCommand(command) {
  const found = command.match(/gate\.mjs["']?\s+(begin|resume|end|last-unit)(?![\w-])/)
  if (!found) return null
  const verb = found[1]
  let text = command.slice(found.index + found[0].length)
  // An outcome may describe a flag such as --stage. Keep its words out of the other options.
  const outcome = verb === 'begin' && option(text, 'check')
  if (outcome) text = text.replace(outcome.raw, ' ')
  const pick = (name) => {
    const value = flag(text, name)
    return typeof value === 'string' ? value : null
  }
  const check = outcome && typeof outcome.value === 'string' ? outcome.value.trim() : ''
  return { verb, journey: pick('journey'), stage: pick('stage'), run: pick('run'), baseline: pick('baseline'), noTaskList: pick('no-task-list'), ...(outcome ? { check } : {}) }
}

// `home` is the main checkout. The session keeps it, so these ask git nothing.
const evidenceAt = (home) => path.join(home, ...EVIDENCE.split('/'))
const folderOf = (home, run) => path.join(evidenceAt(home), run)
const runFile = (home, run) => path.join(folderOf(home, run), 'run.json')

// A worktree that did not exist when the run opened has no earlier state to compare with.
const MADE_LATER = 'new'

// Reads the worktrees as they are now. A shell line can add a worktree and change it at once, so the first
// stamp would already hold the change. The folders the last shell line added are therefore the run's, and
// are marked as made later. Only those: another session may add a worktree of its own at the same moment.
function withTrees(state, cwd, text = '') {
  const list = worktrees(cwd)
  const added = (state.adding ?? []).map(real)
  const made = list.filter((top) => added.includes(real(top)))
  const stamps = { ...(state.stamps ?? {}) }
  for (const top of made) if (stamps[slash(top)] == null) stamps[slash(top)] = MADE_LATER
  return touch({ ...state, stamps, trees: { list }, adding: treesAdded(text, cwd) }, made)
}

// A worktree becomes the run's the first time a hook call names it. That call has not run yet, so the
// stamp taken here is the state before the run's own change.
function touch(state, tops) {
  const stamps = { ...(state.stamps ?? {}) }
  const touched = new Set(ownTrees(state))
  const size = touched.size
  for (const top of tops.filter(Boolean)) {
    const key = slash(top)
    if (touched.has(key)) continue
    touched.add(key)
    if (stamps[key] == null) stamps[key] = treeStamp(top)
  }
  return touched.size === size && state.touched ? state : { ...state, stamps, touched: [...touched] }
}

// A session that began under an older hook holds a stamp for every worktree and no list of its own. It is judged on all of them.
const ownTrees = (state) => state.touched ?? Object.keys(state.stamps ?? {})

// A worktree that changed and was then removed stays in the list, since its change still needs a report.
function changedTrees(state) {
  const before = state.stamps ?? {}
  const seen = new Set(state.changed ?? [])
  for (const top of ownTrees(state)) {
    if (seen.has(top) || before[top] == null) continue
    if (before[top] === MADE_LATER) {
      if (fs.existsSync(top) && !untouched(top, Date.parse(state.openedAt ?? '') || 0)) seen.add(top)
      continue
    }
    const stamp = treeStamp(top)
    if (stamp != null && stamp !== before[top]) seen.add(top)
  }
  return [...seen]
}

// Where a path sits: in the evidence folder, among the plans, in the code, or outside the repository.
// `stray` names the linked worktree whose own evidence folder the path is in. The run's folder is never there.
function place(file, cwd, trees) {
  const target = path.resolve(cwd, file ?? '')
  const top = treeOf(target, trees)
  if (!top) return { where: 'outside', top: null, stray: null }
  const relative = slash(path.relative(real(top), real(target)))
  const where = relative.startsWith(`${EVIDENCE}/`) ? 'evidence' : PLAN_PATHS.some((name) => relative === name || relative.startsWith(`${name}/`)) ? 'plan' : 'code'
  return { where, top, stray: strayEvidence(target, trees) }
}

// The evidence folder ignores itself in git, so no commit carries a screenshot or a video.
function ignoreEvidence(home) {
  const file = path.join(evidenceAt(home), '.gitignore')
  if (fs.existsSync(file)) return
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, `*${os.EOL}`)
}

// One hash for the names, sizes and times of what a baseline holds. It tells a finished capture from one still being written.
export function baselineMark(target) {
  const hash = createHash('sha256')
  const walk = (file) => {
    const stat = fs.statSync(file, { throwIfNoEntry: false })
    if (!stat) return
    if (stat.isDirectory()) for (const name of fs.readdirSync(file).sort()) walk(path.join(file, name))
    else hash.update(`${file}:${stat.size}:${stat.mtimeMs}`)
  }
  walk(target)
  return hash.digest('hex').slice(0, 16)
}

// The file a baseline path means: as written from the folder the call ran in, or from the main checkout.
function baselineFile(baseline, home, cwd) {
  return [path.resolve(cwd, baseline), path.resolve(home, baseline)].find((target) => fs.existsSync(target)) ?? null
}

const PAUSED_STAYS_OPEN = 'this run is paused, and a paused run stays open. Do not end it. A new session goes on with it through the resume command.'

// Says what is wrong with a gate command, or null. `run` is the run the session is on, when it has one.
// `home` is the main checkout, and `cwd` the folder the command ran in.
export function judge(command, home, run = null, cwd = home) {
  if (command.verb === 'resume') {
    if (!command.run) return 'resume needs --run <short-name>.'
    const existing = readJson(runFile(home, command.run))
    if (existing?.closedBy === 'user') return 'The user closed this run without verification. Start a new run for further work.'
    return existing ? null : `run "${command.run}" does not exist in this project.`
  }
  if (command.verb === 'last-unit') return run ? null : 'no run is open in this session.'
  if (command.verb === 'end') {
    if (!run) return 'no run is open in this session.'
    return readJson(runFile(home, run))?.paused ? PAUSED_STAYS_OPEN : null
  }
  if (command.check === '' || /[\r\n]/.test(command.check ?? '')) return 'Write the acceptance check on one line.'
  if (!command.journey) return `begin needs --journey <name>. The journeys are ${Object.keys(JOURNEYS).join(', ')}, and none when no journey fits.`
  if (command.journey !== 'none' && !JOURNEYS[command.journey]) return `journey "${command.journey}" does not exist. The journeys are ${Object.keys(JOURNEYS).join(', ')}, and none when no journey fits.`
  if (!command.stage) return 'begin needs --stage <playbook>.'
  if (command.stage !== 'none' && !fs.existsSync(path.join(playbooks, `${command.stage}.md`))) return `stage "${command.stage}" has no playbook file. Use a playbook from playbooks/README.md, or --stage none when none fits.`
  const fits = command.journey === 'none' || command.stage === 'none' || WAYS_TO_RUN.includes(command.stage) || JOURNEYS[command.journey].includes(command.stage)
  if (!fits) return `stage "${command.stage}" is not part of the journey "${command.journey}". Its stages are ${JOURNEYS[command.journey].join(', ')}.`
  const name = command.run ?? run
  if (!name) return 'begin needs --run <short-name> the first time. It names the evidence folder.'
  // A run that delivered units leaves that stage only with its run log written.
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) return `run name "${name}" must be lower case letters, digits, and hyphens.`
  const metadata = runFile(home, name)
  const standing = readJson(metadata)
  if (fs.existsSync(decisionPath(stateDir(), metadata)) && (!standing || standing.id !== name || !Array.isArray(standing.stages))) {
    return 'The run metadata is missing or damaged. Restore it or choose another run name.'
  }
  if (standing?.closedBy === 'user') return 'The user closed this run without verification. Start a new run for further work.'
  if (standing && command.check && command.check !== standing.acceptance) return 'Keep the original check for this run. Omit --check on later stages or start a new run for another goal.'
  if (standing && UNIT_STAGES.has(standing.stage) && command.stage !== standing.stage && !fs.existsSync(path.join(folderOf(home, name), 'run-log.md'))) {
    return `this run delivered units and has no run log. Write one row per unit in ${path.join(folderOf(home, name), 'run-log.md')} first: the unit, its branch or commit, its check result, and the reviewer's status.`
  }
  if (!BASELINE_STAGES.has(command.stage)) return null
  const wanted = path.join(folderOf(home, name), 'baseline')
  if (!command.baseline) return `the stage "${command.stage}" needs --baseline <path>. Save the state before the change in ${wanted} first: the failing reproduction, the first measurement, the pin, or the captures.`
  const target = baselineFile(command.baseline, home, cwd)
  if (!target) return `baseline "${command.baseline}" does not exist. Capture it in ${wanted} first.`
  // A worktree made for the change has its own evidence folder path. The run's folder is in the main checkout.
  const stray = strayEvidence(target, worktrees(home))
  if (stray) return `baseline "${command.baseline}" sits in the worktree ${stray}, and the run keeps its evidence in the main checkout. Move it to ${wanted} and name that path.`
  const empty = fs.statSync(target).isDirectory() ? fs.readdirSync(target).length === 0 : fs.statSync(target).size === 0
  return empty ? `baseline "${command.baseline}" is empty. Capture it first.` : null
}

// What stops a gate command the session's own state knows about: the task list, a change with no report, and a run
// that changed nothing and has not answered its principles.
function refusal(command, state, home, input) {
  // A stored acceptance check replaces the task list for the entire run, including a resume.
  const starts = command.verb === 'begin' || command.verb === 'resume'
  const name = command.run ?? state.run
  const existing = starts && name ? readJson(runFile(home, name)) : null
  const needsTasks = starts && !(existing ? existing.acceptance : command.check)
  if (needsTasks && !input.turn_id && !state.tasks && !command.noTaskList) return TASK_LIST_FIRST
  if (command.verb !== 'end') return null
  const current = state.run ? readJson(runFile(home, state.run)) : null
  if (state.run && !current && readRaw(decisionPath(stateDir(), runFile(home, state.run)))) return 'The run metadata is missing or damaged.'
  if (current?.decisionRevision && current.closedBy !== 'user' && !verifiedReport(state, home)) return 'The user revised this run. End it with a current verified evidence report, or let the user close it without verification.'
  if (changed(state) || (state.run && readJson(runFile(home, state.run))?.changed?.length)) return reportIsCurrent(state, home) ? null : `This run changed files and has no current evidence report. ${howToReport(home, state.run)}`
  return state.run ? (principlesOwed(state, home, input)?.text ?? null) : null
}

// What a run that changed nothing still owes before it ends, as a code and the text for the agent: an answer to each
// principle its playbooks name, in evidence.json, and an open of each principle it has an entry for.
// The hook first adds the files the transcript shows, when the host gives one. null when nothing is owed.
function principlesOwed(state, home, input) {
  const seen = input.transcript_path ? scanTranscript(input.transcript_path, state.openedAt) : null
  if (seen) recordOpened(home, state.run, seen)
  const folder = folderOf(home, state.run)
  const owed = unansweredPrinciples(folder, undefined, { required: true })
  if (owed) return { code: 'principles-unanswered', text: `This run changed no files and its ${owed} Write them in ${path.join(folder, 'evidence.json')}, which may hold only "principles", per playbooks/evidence-and-pr.md. Put the answers in the reply too.` }
  const unopened = seen ? unopenedPrinciples(input, home, state.run, seen) : null
  return unopened ? { code: 'principles-unopened', text: unopened } : null
}

// The principles evidence.json has an entry for whose files the run never opened, as one sentence. An entry written from
// the name alone says nothing about the work. The scan follows no Codex subagent, where most principles are read, and an
// unreadable transcript shows no open, so neither is asked. A run.json without the list was opened before this rule.
function unopenedPrinciples(input, home, name, seen) {
  const opened = readJson(runFile(home, name))?.principlesOpened
  if (input.turn_id || seen.scope === 'unknown' || !Array.isArray(opened)) return null
  const entries = readJson(path.join(folderOf(home, name), 'evidence.json'))?.principles
  const unread = [...new Set((Array.isArray(entries) ? entries : []).map((entry) => (typeof entry?.principle === 'string' ? entry.principle.trim() : null)))].filter((principle) => principle && !opened.includes(principle)).sort()
  return unread.length ? `evidence.json has an entry for ${unread.length === 1 ? 'a principle' : 'principles'} this run never opened: ${unread.map((principle) => `principles/${principle}.md`).join(' and ')}. Read each file, also for an entry with "none", then write the entry from what the file asks.` : null
}

// Carries a gate command out on the session's state and the run's file.
function apply(session, state, command, home, cwd, input) {
  const now = new Date().toISOString()
  if (command.verb === 'end') return save(session, { ...state, ending: true })
  if (command.verb === 'last-unit') {
    writeJson(runFile(home, state.run), { ...readJson(runFile(home, state.run)), lastUnit: true })
    return state
  }
  const name = command.run ?? state.run
  const file = runFile(home, name)
  ignoreEvidence(home)
  // `playbooks` and `tools` exist only in a run opened under the rule that their principles are answered, and
  // `principlesOpened` only in one opened under the rule that an answered principle was read. An older run never gets them.
  const old = readJson(file) ?? { id: name, goal: state.initialGoal, startedAt: now, stages: [], opened: [], subagents: [], stopRefusals: 0, playbooks: [], tools: [], principlesOpened: [] }
  if (command.check && !old.acceptance && command.verb === 'begin') old.acceptance = command.check
  const stages = command.verb === 'resume' || old.stages.at(-1) === command.stage ? old.stages : [...old.stages, command.stage]
  // A pause or a pickup interrupts a run. It never replaces the journey and the stage the run stands at.
  const interrupts = JOURNEYS['the-work-is-interrupted'].includes(command.stage) && old.journey
  const run = command.verb === 'resume' ? { ...old, paused: false } : interrupts ? { ...old, stages, paused: command.stage === 'pause-safely' } : { ...old, journey: command.journey, stage: command.stage, stages, paused: false, baseline: command.baseline ?? old.baseline ?? null }
  // The baseline's mark lets a later edit tell that the capture was still being written when the stage began.
  // Only a capture in the run's folder is marked. A failing test named as the baseline is code the fix may change.
  const target = BASELINE_STAGES.has(command.stage) && command.baseline ? baselineFile(command.baseline, home, cwd) : null
  const captured = target && real(target).startsWith(real(evidenceAt(home)) + path.sep)
  const baseline = command.verb === 'resume' || interrupts ? (state.baseline ?? null) : captured ? { path: target, mark: baselineMark(target) } : null
  // A run the close command closed is held to the stop rule again once a session begins or resumes it.
  const { worktrees: _old, closedBy: _closedBy, closedAt: _closedAt, outcome: _outcome, ...kept } = run
  const hookReceipt = { stage: command.stage ?? run.stage, event: input.hook_event_name, at: now }
  writeJson(decisionPath(stateDir(), file), snapshot(kept))
  writeJson(file, { ...kept, open: true, hookReceipt, trees: treesOfRun(kept.trees, { ...state, run: name }) })
  return save(session, { ...state, phase: 'begun', run: name, ending: false, closed: false, baseline })
}
function save(session, state) {
  writeState(session, state)
  return state
}

// The run's worktrees and the stamp each had when the run first saw it. The report script reads this
// to stamp the report on the code the run changed, in whichever worktree that code is.
function treesOfRun(old, state) {
  const stamps = state.stamps ?? {}
  return { ...(old ?? {}), ...Object.fromEntries(ownTrees(state).filter((top) => stamps[top] != null).map((top) => [top, old?.[top] ?? stamps[top]])) }
}
function recordTrees(state, home) {
  if (!state.run) return
  const file = runFile(home, state.run)
  const run = readJson(file)
  if (!run) return
  const trees = treesOfRun(run.trees, state)
  const changed = [...new Set([...(run.changed ?? []), ...(state.changed ?? [])])]
  if (JSON.stringify(trees) !== JSON.stringify(run.trees ?? {}) || changed.length !== (run.changed ?? []).length) writeJson(file, { ...run, trees, changed })
}

// The gate command leaves a file when the hook could not read the command's text, such as a path held in a
// shell variable. The file sits beside the session's state and carries the session's id, so only that
// session's hook takes it. A host that gives the shell no session id leaves a file with no owner.
const sessionKey = (session) => String(session).replace(/[^\w-]/g, '_')
const pendingFile = (session) => path.join(stateDir(), `pending-${sessionKey(session)}.json`)
const loosePending = () => (fs.existsSync(stateDir()) ? fs.readdirSync(stateDir()).filter((name) => /^pending-any-.*\.json$/.test(name)).map((name) => path.join(stateDir(), name)) : [])

// A file with no owner is taken only by the session of the same project whose shell call was the last to
// start before it was written. A begin with no run name could be anyone's, so it is never taken.
function looseFor(state, home) {
  if (!state.shellAt) return null
  const others = fs.readdirSync(stateDir()).filter((name) => name.endsWith('.json') && !name.startsWith('pending-')).map((name) => readJson(path.join(stateDir(), name))).filter((other) => other?.home === state.home && other.shellAt > state.shellAt)
  for (const file of loosePending()) {
    const command = readJson(file)
    if (!command || Date.now() - Date.parse(command.at) > PENDING_KEPT_MS) fs.rmSync(file, { force: true })
    else if (command.top === slash(home) && command.at >= state.shellAt && !others.some((other) => other.shellAt <= command.at) && !(command.verb === 'begin' && !command.run)) return file
  }
  return null
}

// Two readings of one gate command. A run name left out in one of them is the session's own run.
const sameCommand = (one, other) => Boolean(one && other) && one.verb === other.verb && one.journey === other.journey && one.stage === other.stage && one.check === other.check && (!one.run || !other.run || one.run === other.run)

function registration(home, name, stage) {
  const run = readJson(runFile(home, name))
  const receipt = run?.hookReceipt
  if (!run?.open || receipt?.stage !== stage) return null
  const requested = (fs.existsSync(stateDir()) ? fs.readdirSync(stateDir()) : [])
    .filter((file) => file.startsWith('pending-'))
    .map((file) => readJson(path.join(stateDir(), file)))
    .some((pending) => pending?.run === name && pending.top === slash(home)
      && (pending.stage === stage || pending.verb === 'resume')
      && Date.now() - Date.parse(pending.at) <= PENDING_KEPT_MS)
  return requested ? null : receipt
}

function takePending(session, state, home, input) {
  const own = pendingFile(session)
  const file = fs.existsSync(own) ? own : looseFor(state, home)
  if (!file) return state
  const command = readJson(file)
  fs.rmSync(file, { force: true })
  if (!command || command.at < state.openedAt || judge(command, home, state.run, command.cwd ?? home)) return state
  // The hook already carried this command out when it could read the shell line.
  if (sameCommand(state.applied && parseCommand(state.applied), command) && state.appliedAt > Date.parse(command.at) - 60000) return state
  // The shell already told the agent this command was noted, so it is judged as the shell judged it, with no transcript.
  // What only the transcript shows is asked by the stop, which can say so.
  if (refusal(command, state, home, { ...input, transcript_path: undefined })) return state
  return apply(session, state, command, home, command.cwd ?? home, input)
}

function packageFilesNamed(text, command = text) {
  const pathFromEntry = /skills[\\/]+work[\\/]+((?:tools|playbooks|principles|workers)[\\/]+[a-z-]+\.md)/g
  const pathFromFolder =/(?:^|[\s"'`(\\/])((?:tools|playbooks|principles|workers)\/[a-z-]+\.md)/g
  const cdIntoFolder =/\bcd\s+["']?[^\s"';&|]*[\\/](tools|playbooks|principles|workers)[\\/]?["']?(?=\s|;|&|$)/
  const fileNameAlone = /(?:^|[\s"'`])([a-z-]+\.md)\b/g
  const names = [...text.matchAll(pathFromEntry)].map((match) => match[1].replace(/[\\/]+/g, '/'))
  names.push(...[...text.matchAll(pathFromFolder)].map((match) => match[1]))
  const folder = command.match(cdIntoFolder)?.[1]
  if (folder) names.push(...[...command.matchAll(fileNameAlone)].map((match) => `${folder}/${match[1]}`))
  return names.filter((name) => fs.existsSync(path.join(root, 'skills', 'work', ...name.split('/'))))
}

const CODEX_CALLS = new Set(['function_call', 'custom_tool_call'])
const codexCommandAndPaths = (call, args) => [call.input, args?.file_path, args?.path, args?.patch, args?.input, commandText(args)].filter((part) => typeof part === 'string').join(' ')

// Reads from the session's transcript which of the package's files the run opened and which subagents it started.
// A subagent's own tool calls sit in files beside the session's transcript, in Claude Code. A Codex transcript holds
// each call as a `response_item`. Its subagent briefs are encrypted, so a Codex subagent's role comes from its agent type.
export function scanTranscript(file, since) {
  const opened = new Set()
  const subagents = []
  let text = ''
  try {
    text = file ? fs.readFileSync(file, 'utf8') : ''
  } catch {}
  if (!text.trim()) return { opened: [], subagents, scope: 'unknown' }
  const folder = path.join(path.dirname(file), path.basename(file, '.jsonl'), 'subagents')
  const sides = fs.existsSync(folder) ? fs.readdirSync(folder).filter((name) => name.endsWith('.jsonl')).map((name) => path.join(folder, name)) : []
  // The host writes the model each subagent really ran on in a file beside its transcript.
  const models = Object.fromEntries(
    (fs.existsSync(folder) ? fs.readdirSync(folder).filter((name) => name.endsWith('.meta.json')) : [])
      .map((name) => readJson(path.join(folder, name)))
      .filter((meta) => meta?.toolUseId)
      .map((meta) => [meta.toolUseId, meta.model]),
  )
  // What still works in the background, by the id of the call that started it, with the time it started.
  const background = new Map()
  const calls = new Set()
  for (const source of [file, ...sides]) {
    for (const line of (source === file ? text : fs.readFileSync(source, 'utf8')).split('\n')) {
      const codex = line.includes('"response_item"') && /"(function|custom_tool)_call"/.test(line)
      if (!codex && !line.includes('tool_use') && !line.includes('task-notification')) continue
      const entry = readJson2(line)
      if (!entry || (since && entry.timestamp && entry.timestamp < since)) continue
      const call = entry.type === 'response_item' && CODEX_CALLS.has(entry.payload?.type) ? entry.payload : null
      if (call) {
        if (call.call_id && calls.has(call.call_id)) continue
        if (call.call_id) calls.add(call.call_id)
        const args = typeof call.arguments === 'string' ? readJson2(call.arguments) : null
        if (call.name === 'spawn_agent') {
          subagents.push({ role: roleOf({ prompt: call.arguments, subagent_type: args?.agent_type }), model: args?.model ?? 'default', named: Boolean(args?.model) })
          continue
        }
        for (const name of packageFilesNamed(codexCommandAndPaths(call, args))) opened.add(name)
        continue
      }
      const content = entry.message?.content
      // Background work reports its end in a later message that names its call. A subagent that only
      // waits on work of its own sends the same kind of message, and is still at work.
      for (const note of JSON.stringify(content ?? '').split('<task-notification>').slice(1)) {
        const id = note.match(/<tool-use-id>([\w-]+)<\/tool-use-id>/)?.[1]
        if (id && !/is waiting on its own background work/.test(note)) background.delete(id)
      }
      for (const part of Array.isArray(content) ? content : []) {
        if (part.type === 'tool_result' && source === file) {
          const result = JSON.stringify(part.content ?? '')
          const started = result.includes('Async agent launched') || /Command running in background with ID|was moved to the background/.test(result)
          if (started) background.set(part.tool_use_id, Date.parse(entry.timestamp ?? '') || Date.now())
        }
        if (part.type !== 'tool_use') continue
        // The host can write the same call twice in one transcript.
        if (part.id && calls.has(part.id)) continue
        if (part.id) calls.add(part.id)
        if (SUBAGENT_TOOLS.has(part.name)) {
          const role = roleOf(part.input)
          subagents.push({ role, model: models[part.id] ?? part.input?.model ?? 'default', named: Boolean(part.input?.model) })
          continue
        }
        const command = commandText(part.input)
        for (const name of packageFilesNamed(`${part.input?.file_path ?? ''} ${command}`, command)) opened.add(name)
      }
    }
  }
  const working = [...background.values()].filter((startedAt) => Date.now() - startedAt < BACKGROUND_KEPT_MS).length
  return { opened: [...opened].sort(), subagents, scope: sides.length ? 'coordinator and subagents' : 'coordinator', working }
}
function readJson2(text) {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

// A run that changed code needs a reviewer that did not write it. A host with no readable transcript is not judged.
export const unreviewed = (seen) => seen.scope !== 'unknown' && !seen.subagents.some((agent) => agent.role === 'reviewer')

// The two tools that clean a change before anyone is shown it. Which of them the run never opened.
export const untidied = (seen) => (seen.scope === 'unknown' ? [] : ['tools/deslop.md', 'tools/no-comments.md'].filter((file) => !seen.opened.includes(file)))

const logLines = () => (fs.existsSync(logFile()) ? fs.readFileSync(logFile(), 'utf8').split('\n').filter(Boolean).map(readJson2).filter(Boolean) : [])
// The number of runs that ended since the package was last reviewed.
export function runsSinceReview() {
  const lines = logLines()
  return lines.length - 1 - lines.findLastIndex((line) => line.kind === 'review')
}

// The run's one line in the log, from a closed run.json and what was seen of the run: the files it opened, its subagents, and the scope of that scan.
function runLine(home, run, seen) {
  const project = path.basename(home)
  const decision = run.decisionRevision
    ? { decisionRevision: run.decisionRevision, outcome: run.outcome, closedBy: run.closedBy, reason: run.decisionHistory.at(-1).reason }
    : {}
  return { kind: 'run', ...decision, id: `${project}/${run.id}`, project, journey: run.journey, stages: run.stages, opened: seen.opened, subagents: seen.subagents, scope: seen.scope, stopRefusals: run.stopRefusals ?? 0, stopRefusalCodes: run.stopRefusalCodes ?? {}, lessons: seen.opened.includes('tools/record-lesson.md') ? 1 : 0, endedAt: run.endedAt }
}
// Puts one line in the log. A run that ends twice replaces its line.
function writeLine(line) {
  const lines = logLines().filter((old) => old.id !== line.id)
  fs.mkdirSync(path.dirname(logFile()), { recursive: true })
  fs.writeFileSync(logFile(), [...lines, line].map((item) => JSON.stringify(item)).join('\n') + '\n')
}

// Closes run.json and writes the run's line in the log, from the session's transcript.
function finish(session, state, home, input) {
  const file = runFile(home, state.run)
  const run = readJson(file)
  if (!run) return
  // The playbook is read before the stage begins, so the scan starts where the session opened the run.
  const { working: _working, ...seen } = scanTranscript(input.transcript_path, state.openedAt)
  const joined = joinRun(home, run, seen, sessionKey(session))
  const claims = readJson(path.join(folderOf(home, state.run), 'evidence.json'))?.claims
  const outcome = run.closedBy === 'user' ? run.outcome
    : !Array.isArray(claims) || !claims.length ? 'NOT VERIFIED'
      : claims.every((claim) => claim?.verdict === 'VERIFIED') && reportIsCurrent(state, home) ? 'VERIFIED' : 'BLOCKED'
  // A revised run closes unverified only by the user's own decision.
  if ((outcome === 'BLOCKED' && run.acceptance) || (run.decisionRevision && run.closedBy !== 'user' && outcome !== 'VERIFIED')) {
    writeJson(file, { ...run, ...joined, outcome, open: true })
    writeState(session, { ...state, ending: false, ended: false, closed: false })
    return
  }
  const closed = { ...run, ...joined, outcome, open: false, endedAt: new Date().toISOString() }
  writeJson(file, closed)
  writeLine(runLine(home, closed, joined))
  writeState(session, { ...state, ending: false, ended: true, closed: Boolean(state.ending) })
}

// What the run's line holds once one session's scan joins run.json and the run's earlier line: the files every session
// opened, each session's subagents, and the highest counts. A scan replaces only its own session's subagents, since it sees
// all of them from the moment that session opened the run. Subagents recorded before the list by session existed count as
// one earlier session. `seen` is null when no transcript was read. A run that no scan ever saw has the scope `not scanned`.
function joinRun(home, run, seen, key) {
  const old = logLines().find((line) => line.id === `${path.basename(home)}/${run.id}`)
  const earlier = run.subagents?.length ? run.subagents : (old?.subagents ?? [])
  const bySession = { ...(run.subagentsBySession ?? (earlier.length ? { earlier } : {})) }
  if (seen && key) bySession[key] = seen.subagents
  const codes = { ...(old?.stopRefusalCodes ?? {}) }
  for (const [code, count] of Object.entries(run.stopRefusalCodes ?? {})) codes[code] = Math.max(count, codes[code] ?? 0)
  return {
    opened: [...new Set([...(run.opened ?? []), ...(old?.opened ?? []), ...(seen?.opened ?? [])])].sort(),
    subagentsBySession: bySession,
    subagents: Object.values(bySession).flat(),
    scope: seen && seen.scope !== 'unknown' ? seen.scope : (run.scope ?? old?.scope ?? seen?.scope ?? 'not scanned'),
    stopRefusals: Math.max(run.stopRefusals ?? 0, old?.stopRefusals ?? 0),
    stopRefusalCodes: codes,
  }
}

// Every hook call of a session marks the time on its state file, so the file's age is how long the session has been silent.
// A subagent's tool calls carry the session's id and mark it too. A session with no state file has nothing to mark.
function markAlive(session) {
  const now = new Date()
  try {
    fs.utimesSync(stateFile(session), now, now)
  } catch {}
}

// A state file holds its run while its session made a hook call within this time. A session that went away leaves its file behind for good.
const HELD_MS = 60 * 60 * 1000
// The sessions whose state still holds the run: the same project and run, not ended with the end command, and written within HELD_MS.
// The session the command runs in holds its own run whatever the time.
export function holders(home, name, self = null) {
  if (!fs.existsSync(stateDir())) return []
  const own = self ? `${sessionKey(self)}.json` : null
  return fs
    .readdirSync(stateDir())
    .filter((item) => item.endsWith('.json') && !item.startsWith('pending-'))
    .filter((item) => {
      const file = path.join(stateDir(), item)
      const state = readJson(file)
      if (!state || state.run !== name || state.closed || !state.home || real(state.home) !== real(home)) return false
      return item === own || Date.now() - fs.statSync(file).mtimeMs < HELD_MS
    })
    .map((item) => item.replace(/\.json$/, ''))
}

// Closes a run from any shell after the session that owned it went away. With no transcript, the line keeps what
// run.json and the run's earlier line hold. A run that no scan ever saw gets the scope `not scanned`.
// Returns what stops the close, or null.
export function closeRun(home, name, { force = false, self = null } = {}) {
  const file = runFile(home, name)
  const run = readJson(file)
  if (!run) return `run "${name}" does not exist in this project.`
  if (run.open === false) return `run "${name}" is already closed.`
  if (run.paused) return PAUSED_STAYS_OPEN
  const held = holders(home, name, self)
  if (self && held.includes(sessionKey(self))) return 'this session holds the run. End it with the end command.'
  if (held.length && !force) return `the session ${held.join(' and ')} still holds this run and wrote its state within the last ${HELD_MS / 60000} minutes. Close the run there, or add --force when that session is gone.`
  const needsReport = run.acceptance || run.decisionRevision || run.changed?.length || changedTrees({ stamps: run.trees }).length
  if (needsReport && !verifiedReport({ run: name }, home)) return 'This run needs a current verified evidence report. Only the user can close it without verification.'
  const joined = joinRun(home, run, null, null)
  // `endedAt` keeps the time a stop last ended the run, and is the close time for a run no stop ended. `closedAt` is when this command closed it.
  const now = new Date().toISOString()
  const closed = { ...run, ...joined, open: false, endedAt: run.endedAt ?? now, closedAt: now, closedBy: 'close' }
  writeJson(decisionPath(stateDir(), file), snapshot(closed))
  writeJson(file, closed)
  writeLine({ ...runLine(home, closed, joined), closedAt: now, closedBy: 'close' })
  return null
}

function openRuns(home) {
  const folder = evidenceAt(home)
  if (!fs.existsSync(folder)) return []
  return fs.readdirSync(folder).map((name) => readJson(path.join(folder, name, 'run.json'))).filter((run) => run?.open)
}

// The command the host did not load: it stands inside the text, not first.
const NAMED_INSIDE = /(?:^|\n)[ \t]*\/agent-os-beta:work\b/
const NOT_STARTED =
  '[agent-os-beta] This message names the beta\'s command inside its text. The host loads the beta only when the command is the first word the user types, so the beta did not start and nothing holds this session to it. Say that in the first line of your reply, then do the task without the beta.'
const context = (text) => ({ hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: text } })
// Every message inside a begun run may be a correction. No run in the log had recorded one, also where the user corrected the agent.
const LESSON =
  '[agent-os-beta] A run is open. When this message corrects you, follow tools/record-lesson.md. A mistake a later session would repeat goes into the repository\'s policy file, not into private memory, which no other agent sees.'
// The session's own state, not run.json: a passing stop closes run.json while the session is still held to the run.
// Only the end command closes the run for the reminder.
const inBegunRun = (session) => {
  const state = readState(session)
  return state?.phase === 'begun' && Boolean(state.run) && !state.closed
}

function decide(session, input, decision) {
  const state = readState(session)
  const file = runFile(state.home, state.run)
  const run = readJson(file)
  if (!run || run.closedBy || run.paused) return allow()
  const { field, value, reason } = decision
  if (field === 'acceptance' && !run.acceptance) return context('This older run keeps its task list. Start a new run to use a stored check.')
  const previous = { goal: run.goal, requestedScope: run.requestedScope, acceptance: run.acceptance }
  const revision = (run.decisionRevision ?? 0) + 1
  const at = new Date().toISOString()
  const entry = { revision, at, previous, field, value, reason }
  const revised = { ...run, decisionRevision: revision, decisionHistory: [...(run.decisionHistory ?? []), entry] }
  if (field === 'close' || field === 'interrupt') {
    const closed = { ...revised, closedBy: 'user', closedAt: at, outcome: field === 'interrupt' ? 'INTERRUPTED' : 'NOT VERIFIED' }
    writeJson(decisionPath(stateDir(), file), snapshot(closed))
    writeJson(file, closed)
    finish(session, { ...state, ending: true }, state.home, input)
    return context('The user closed this run without verification. Stop work. Say what remains unverified. Do not claim success.')
  }
  const updated = { ...revised, [field]: value, outcome: undefined, open: true }
  writeJson(decisionPath(stateDir(), file), snapshot(updated))
  writeJson(file, updated)
  writeState(session, { ...state, ending: false, ended: false, stopBlocks: 0 })
  return context('User decision recorded. Read run.json again. Rerun the affected checks and rebuild evidence with decisionRevision ' + revision + '.')
}

export function handle(input) {
  const session = input.session_id
  if (!session) return allow()
  markAlive(session)
  const cwd = input.cwd ?? process.cwd()
  if (input.hook_event_name === 'UserPromptSubmit') {
    if (typeof input.prompt !== 'string' || input.agent_id || input.agent_type || input.tool_input || input.tool_name || (input.role && input.role !== 'user')) return allow()
    const prompt = input.prompt.trim()
    const decision = userDecision(prompt)
    if (decision && inBegunRun(session)) return decide(session, input, decision)
    if (!startsRun(prompt)) {
      if (NAMED_INSIDE.test(prompt)) return context(NOT_STARTED)
      return inBegunRun(session) ? context(LESSON) : allow()
    }
    const list = worktrees(cwd)
    const home = list[0]
    const here = treeOf(cwd, list)
    for (const name of fs.existsSync(stateDir()) ? fs.readdirSync(stateDir()).filter((item) => item.startsWith('pending-')) : []) {
      const file = path.join(stateDir(), name)
      if (Date.now() - (Date.parse(readJson(file)?.at ?? '') || 0) > PENDING_KEPT_MS) fs.rmSync(file, { force: true })
    }
    // The folder the session stands in is the run's from the start. The agent's own shell works there.
    writeState(session, {
      phase: 'open',
      initialGoal: prompt.replace(CODEX_MENTION, '').replace(COMMAND, '').trim(),
      openedAt: new Date().toISOString(),
      home,
      trees: { list },
      stamps: here ? { [slash(here)]: treeStamp(here) } : {},
      touched: here ? [slash(here)] : [],
    })
    const open = openRuns(home).map((run) => `${run.id} (${run.journey}, stage ${run.stage})`)
    const resume = open.length ? ` Runs still open in this project: ${open.join(', ')}. To go on with one, run: node "${script}" resume --run <short-name>.` : ''
    const review = runsSinceReview() >= REVIEW_AFTER ? ` ${runsSinceReview()} runs have ended since the package was last reviewed. End your reply with one line that says a review is due. Start nothing for it yourself.` : ''
    return context(`[agent-os-beta] A run is open. Edits are refused until it has begun. ${HOW_TO_BEGIN} The run keeps its evidence in ${path.join(evidenceAt(home), '<short-name>')}, in the main checkout, also when the work is in another worktree.${resume}${review}`)
  }
  const stored = readState(session)
  if (!stored) return allow()
  const home = stored.home ?? mainTop(cwd)
  if (stored.run && readJson(runFile(home, stored.run))?.closedBy === 'user') return allow()
  const taken = takePending(session, stored, home, input)
  if (input.hook_event_name === 'Stop') return handleStop(input, taken.adding?.length ? save(session, withTrees(taken, cwd)) : taken, home)
  if (input.hook_event_name !== 'PreToolUse') return allow()
  if (isTaskTool(input.tool_name)) {
    if (!taken.tasks) writeState(session, { ...taken, tasks: true })
    return allow()
  }
  if (SUBAGENT_TOOLS.has(input.tool_name)) {
    if (taken.closed || input.tool_input?.subagent_type === 'fork') return allow()
    const role = roleOf(input.tool_input)
    if (input.tool_input?.model) return role === 'builder' ? builderBrief(input.tool_input, taken, home) : allow()
    const model = roleModels()[role]
    const which = model ? `skills/work/roles.md gives the role ${role} the model \`${model}\`` : 'skills/work/roles.md names the model for each role'
    return deny(`A subagent in a run is started with a model, or the host picks one. ${which}. Pass that model, or the one the user's own instructions set for the role, in the call.`)
  }
  const keep = (state) => {
    if (JSON.stringify(state) === JSON.stringify(taken)) return
    writeState(session, state)
    recordTrees(state, home)
  }
  if (SHELL_TOOLS.has(input.tool_name)) {
    const text = commandText(input.tool_input)
    const command = parseCommand(text)
    if (command) {
      const problem = judge(command, home, taken.run, cwd) ?? refusal(command, taken, home, input)
      if (problem) return deny(problem)
      const started = Date.now()
      const shellAt = new Date(started).toISOString()
      apply(session, { ...taken, applied: text, appliedAt: started, shellAt }, command, home, cwd, input)
      return allow()
    }
    const state = withTrees(taken, cwd, text)
    const here = treeOf(cwd, state.trees.list)
    // A shell command cannot be judged before it runs. The next call sees what the last one changed.
    const first = here ? state.stamps?.[slash(here)] : null
    if (state.phase === 'open' && !state.early && first != null && treeStamp(here) !== first) {
      writeState(session, { ...state, early: true })
      return deny(`A file changed before this run began. Undo that change, begin the run, then make the change again. ${HOW_TO_BEGIN}`)
    }
    const named = touch(state, [here, ...treesNamed(text, state.trees.list)])
    // A host that gives the shell no session id leaves a gate command with no owner. The time of this call tells whose it is.
    keep(input.turn_id ? { ...named, shellAt: new Date().toISOString() } : named)
    return allow()
  }
  if (!EDIT_TOOLS.has(input.tool_name)) return allow()
  const state = withTrees(taken, cwd)
  const targets = editedPaths(input.tool_input)
  if (targets.some(file => {
    const target = real(path.resolve(cwd, file))
    return target.startsWith(real(stateDir()) + path.sep) || /[/\\]evidence[/\\][^/\\]+[/\\]run\.json$/i.test(target)
  })) return deny('The host owns run metadata. Only a direct user instruction can change a decision.')
  const places = targets.map((file) => place(file, cwd, state.trees.list))
  const stray = places.find((spot) => spot.stray)?.stray
  if (stray) return deny(`This file is in the evidence folder of the worktree ${stray}. The run keeps its evidence in ${state.run ? folderOf(home, state.run) : path.join(evidenceAt(home), '<run>')}, in the main checkout. Write it there.`)
  if (places.length && places.every((spot) => spot.where === 'evidence')) return allow()
  if (state.phase !== 'begun') return deny(`This run has not begun, so no file may change yet. ${HOW_TO_BEGIN}`)
  if (places.length && places.every((spot) => spot.where !== 'code')) return allow()
  if (state.baseline && baselineMark(state.baseline.path) !== state.baseline.mark) {
    return deny(`The baseline ${state.baseline.path} changed after the stage began, so it was still being written or was captured again. Wait until it is complete, then run the begin command for this stage again.`)
  }
  keep(touch({ ...state, edited: true, lastEditAt: Date.now() }, places.map((spot) => spot.top)))
  return allow()
}

const reportScript = path.join(root, 'scripts', 'evidence-report.mjs')
function howToReport(home, run) {
  const folder = run ? folderOf(home, run) : path.join(evidenceAt(home), '<run>')
  return `Follow playbooks/evidence-and-pr.md. The run's folder is ${folder}, in the main checkout. Then run: node "${reportScript}" "${folder}". Give a claim the verdict INCONCLUSIVE when no check could run.`
}
const changed = (state) => Boolean(state.edited) || changedTrees(state).length > 0
function verifiedReport(state, home) {
  const claims = readJson(path.join(folderOf(home, state.run), 'evidence.json'))?.claims
  return reportIsCurrent(state, home) && Array.isArray(claims) && claims.length > 0 && claims.every((claim) => claim?.verdict === 'VERIFIED')
}

function reportIsCurrent(state, home) {
  const folder = evidenceAt(home)
  const names = state.run ? [state.run] : fs.existsSync(folder) ? fs.readdirSync(folder) : []
  return names.some((name) => {
    try {
      const file = runFile(home, name)
      const stored = readRaw(decisionPath(stateDir(), file))
      if (stored && JSON.stringify(snapshot(readRaw(file))) !== JSON.stringify(stored)) return false
      check(path.join(folder, name))
      return true
    } catch {
      return false
    }
  })
}

// This run's evidence saved in a linked worktree's own folder, which the report never reads. Another run's folder there is not this run's.
function strayNote(state, home) {
  if (!state.run) return ''
  const found = ownTrees(state)
    .filter((top) => real(top) !== real(home))
    .map((top) => path.join(top, ...EVIDENCE.split('/'), state.run))
    .filter((folder) => fs.existsSync(folder) && fs.readdirSync(folder).length > 0)
  return found.length ? ` Evidence was also saved in ${found.join(' and ')}, where the report does not read it. Move what the report needs to the run's folder.` : ''
}

// When the newest commit landed in the run's worktrees, in milliseconds. 0 when none landed since the run opened.
function lastCommitAt(state) {
  const opened = Date.parse(state.openedAt ?? '') || 0
  const times = ownTrees(state).map((top) => Number(git(top, ['log', '-1', '--format=%ct'])?.trim() ?? 0) * 1000)
  const newest = Math.max(0, ...times)
  return newest >= opened - 1000 ? newest : 0
}

// A run that changed files may not end a turn without a report built from the code as it is now.
function handleStop(input, before, home) {
  const session = input.session_id
  const run = before.run ? readJson(runFile(home, before.run)) : null
  // A run the close command closed stays closed. A stop of a session still on it neither counts nor rewrites its line.
  if (run?.closedBy === 'close' || run?.closedBy === 'user') return allow()
  const trees = changedTrees(before)
  const state = trees.length === (before.changed ?? []).length ? before : save(session, { ...before, changed: trees })
  if (state !== before) recordTrees(state, home)
  if (!(state.edited || trees.length || run?.changed?.length) || run?.paused) {
    if (!state.ending || !run || run.paused) {
      // A later session of the run answers for what this one read, so each stop keeps what it saw opened.
      if (run && input.transcript_path) recordOpened(home, state.run, scanTranscript(input.transcript_path, state.openedAt))
      return allow()
    }
    // A run that changed nothing ends once it answered its principles. The scan may show a playbook the end command did not see.
    const owed = principlesOwed(state, home, input)
    if (owed) return refuseStop(session, state, run, home, owed)
    finish(session, state, home, input)
    return allow()
  }
  // A turn may end while a subagent or a background command still works. The rule is asked again when the next turn ends.
  const seen = scanTranscript(input.transcript_path, state.openedAt)
  if (run) recordOpened(home, state.run, seen)
  if (seen.working) return allow()
  const missing = stopMissing(input, state, run, home, seen)
  if (!missing) {
    // The count is of refusals in a row. A stop that passes starts it again.
    const calm = state.stopBlocks ? save(session, { ...state, stopBlocks: 0 }) : state
    if (run && !(UNIT_STAGES.has(run.stage) && !run.lastUnit)) finish(session, calm, home, input)
    return allow()
  }
  return refuseStop(session, state, run, home, missing)
}

// Refuses a stop and counts the refusal under its code. After two refusals in a row the turn may end.
function refuseStop(session, state, run, home, missing) {
  const blocks = (state.stopBlocks ?? 0) + 1
  // After two refusals the turn may end, so a report that cannot be built never loops the session.
  // The count then starts again, so the next turn is held to the rule as well. The first real run was
  // released once and then ended 24 turns in a row with no report.
  writeState(session, { ...state, stopBlocks: blocks > STOP_BLOCK_LIMIT ? 0 : blocks })
  const standing = run ? readJson(runFile(home, state.run)) : null
  if (standing) {
    const codes = standing.stopRefusalCodes ?? {}
    writeJson(runFile(home, state.run), { ...standing, stopRefusals: (standing.stopRefusals ?? 0) + 1, stopRefusalCodes: { ...codes, [missing.code]: (codes[missing.code] ?? 0) + 1 } })
  }
  if (blocks > STOP_BLOCK_LIMIT) {
    const early = state.early ? ' A file also changed before the run began.' : ''
    return { systemMessage: `[agent-os-beta] The turn ended without what the stop rule asks for.${early}` }
  }
  return { decision: 'block', reason: `[agent-os-beta] ${missing.text}` }
}

// Adds what the transcript scan saw the run open to run.json, so the report asks for the principles those files name:
// the playbooks by name in `playbooks`, and the tools and role files by path in `tools`. A unit of deliver-units runs
// playbooks that the run's stages do not list. A run.json without a list was opened before its rule, and that list stays out.
function recordOpened(home, name, seen) {
  const file = runFile(home, name)
  const run = readJson(file)
  if (!run) return
  const join = (list, found) => (Array.isArray(list) ? [...new Set([...list, ...found])] : list)
  const playbooks = join(run.playbooks, seen.opened.map((item) => item.match(/^playbooks\/([a-z0-9-]+)\.md$/)?.[1]).filter(Boolean))
  const tools = join(run.tools, seen.opened.filter((item) => /^(tools|workers)\/[a-z0-9-]+\.md$/.test(item)))
  const principlesOpened = join(run.principlesOpened, seen.opened.map((item) => item.match(/^principles\/([a-z0-9-]+)\.md$/)?.[1]).filter(Boolean))?.sort()
  const grew = [[playbooks, run.playbooks], [tools, run.tools], [principlesOpened, run.principlesOpened]].some(([now, before]) => now?.length !== before?.length)
  if (grew) writeJson(file, { ...run, playbooks, tools, ...(principlesOpened ? { principlesOpened } : {}) })
}

// What the stop rule still asks of a run that changed files, as a stable code and the text for the agent. null when nothing is missing.
// The codes are counted per run in run.json and in the run's line in the log.
function stopMissing(input, state, run, home, seen) {
  if (run && UNIT_STAGES.has(run.stage) && !run.lastUnit) {
    // The log is the record a new session recovers from, so it is asked for when a unit has landed, not at each edit.
    const log = path.join(folderOf(home, state.run), 'run-log.md')
    const written = fs.statSync(log, { throwIfNoEntry: false })?.mtimeMs ?? 0
    if (written >= Math.max(1, lastCommitAt(state))) return null
    return { code: 'run-log-stale', text: `This run delivers several units, and its run log is older than the last commit. Write the unit, its branch, its check result, and the next step in ${log}. When the last unit is in, run: node "${script}" last-unit.` }
  }
  // A report can be current and still lack an answer: the scan may see a playbook after the report was built.
  const unanswered = run ? unansweredPrinciples(folderOf(home, state.run)) : null
  if (unanswered) return { code: 'principles-unanswered', text: `This run changed files, and its ${unanswered} Answer each per playbooks/evidence-and-pr.md, then rebuild the report.` }
  const unopened = run ? unopenedPrinciples(input, home, state.run, seen) : null
  if (unopened) return { code: 'principles-unopened', text: `This run changed files, and its ${unopened} Then rebuild the report.` }
  if (!reportIsCurrent(state, home)) return { code: 'no-report', text: `This run changed files and has no evidence report built from the code as it is now. ${howToReport(home, state.run)}${strayNote(state, home)}` }
  // A Codex transcript names a subagent start another way, so the rule holds in Claude Code only.
  const selfReviewed = run?.acceptance && readJson(path.join(folderOf(home, state.run), 'evidence.json'))?.review?.mode === 'self'
  if (!input.turn_id && unreviewed(seen) && !selfReviewed) return { code: 'no-reviewer', text: 'This run changed files and no reviewer subagent was started. Start one whose brief opens with worker.md and workers/reviewer.md, per tools/check.md. Act on what it finds, then rebuild the report.' }
  if (!input.turn_id && untidied(seen).length) return { code: 'not-tidied', text: `This run changed files and never opened ${untidied(seen).join(' and ')}. Read each one, run it on the change, then rebuild the report.` }
  return null
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [mode, ...args] = process.argv.slice(2)
  const cwd = process.cwd()
  if (['begin', 'resume', 'end', 'last-unit'].includes(mode)) {
    const text = `gate.mjs ${mode} ${args.map((arg) => (/\s/.test(arg) ? `"${arg}"` : arg)).join(' ')}`
    const command = parseCommand(text)
    // The host gives the shell the session's id. With it the command is judged on the session's own state,
    // from whichever folder it was run in, and only that session's hook takes it.
    const session = process.env.AGENT_OS_BETA_SESSION ?? process.env.CLAUDE_CODE_SESSION_ID ?? null
    const state = session ? readState(session) : null
    const home = state?.home ?? mainTop(cwd)
    // The hook already carried the command out when it could read the shell line.
    const done = sameCommand(state?.applied && parseCommand(state.applied), command) && Date.now() - state.appliedAt < 60000
    const problem = done ? null : state ? (judge(command, home, state.run, cwd) ?? refusal(command, state, home, {})) : mode === 'begin' || mode === 'resume' ? judge(command, home, command.run ?? 'unknown', cwd) : null
    if (problem) {
      console.error(`[agent-os-beta] ${problem}`)
      process.exitCode = 1
    } else {
      const file = session ? pendingFile(session) : path.join(stateDir(), `pending-any-${process.pid}-${Date.now()}.json`)
      if (!done) writeJson(file, { ...command, text, cwd, top: slash(home), at: new Date().toISOString() })
      const name = command.run ?? state?.run
      const where = mode === 'begin' && name ? ` The run's folder is ${folderOf(home, name)}.` : ''
      const answers = mode === 'end' && name && !readJson(runFile(home, name))?.acceptance && fs.existsSync(path.join(folderOf(home, name), 'evidence.json')) ? ` The run's answers to its principles are in ${path.join(folderOf(home, name), 'evidence.json')}. Put them in the reply too.` : ''
      if (mode === 'begin') {
        console.log(done ? `Stage registered by the hook.${where}` : `Stage requested. Hook acknowledgement is pending.${where}`)
      } else console.log(`${mode} noted.${answers}`)
    }
  } else if (mode === 'close') {
    const text = args.map((arg) => (/\s/.test(arg) ? `"${arg}"` : arg)).join(' ')
    const name = flag(text, 'run')
    const self = process.env.AGENT_OS_BETA_SESSION || process.env.CLAUDE_CODE_SESSION_ID || null
    const problem = typeof name === 'string' ? closeRun(mainTop(cwd), name, { force: flag(text, 'force') === true, self }) : 'close needs --run <short-name>.'
    if (problem) {
      console.error(`[agent-os-beta] ${problem}`)
      process.exitCode = 1
    } else console.log(`run "${name}" closed. Its line is in ${logFile()}.`)
  } else if (mode === 'review') {
    fs.mkdirSync(path.dirname(logFile()), { recursive: true })
    fs.appendFileSync(logFile(), `${JSON.stringify({ kind: 'review', at: new Date().toISOString() })}\n`)
    console.log('review noted.')
  } else if (mode === 'receipt') {
    const text = args.join(' ')
    const name = flag(text, 'run')
    const stage = flag(text, 'stage')
    if (typeof name !== 'string' || !/^[\w-]+$/.test(name) || typeof stage !== 'string') {
      console.error('receipt needs --run <short-name> and --stage <playbook>.')
      process.exitCode = 2
    } else {
      const home = mainTop(cwd)
      const receipt = registration(home, name, stage)
      if (!receipt) {
        console.error(`[agent-os-beta] No hook acknowledgement for run "${name}", stage "${stage}". Inspect the loaded and trusted hooks before treating the run as registered.`)
        process.exitCode = 1
      } else console.log(JSON.stringify({ run: name, ...receipt, file: runFile(home, name) }))
    }
  } else if (mode === 'status') {
    const open = openRuns(mainTop(cwd))
    console.log(open.length ? open.map((run) => `${run.id}: ${run.journey}, stage ${run.stage}`).join('\n') : 'no open run in this project.')
    console.log(`${runsSinceReview()} runs since the last review.`)
  } else if (mode === 'hook') {
    let raw = ''
    for await (const chunk of process.stdin) raw += chunk
    let output = {}
    try {
      const input = JSON.parse(raw || '{}')
      if (process.env.AGENT_OS_BETA_DEBUG) fs.appendFileSync(process.env.AGENT_OS_BETA_DEBUG, `${JSON.stringify(input)}\n`)
      output = handle(input)
    } catch (error) {
      // A broken hook must not block the user's work.
      output = { systemMessage: `agent-os-beta gate failed and was skipped: ${error.message}` }
    }
    process.stdout.write(JSON.stringify(output))
  } else {
    console.error('usage: gate.mjs hook | begin --journey <name> --stage <playbook> --run <short-name> [--baseline <path>] | resume --run <short-name> | last-unit | end | close --run <short-name> [--force] | review | status | receipt --run <short-name> --stage <playbook>')
    process.exitCode = 2
  }
}
