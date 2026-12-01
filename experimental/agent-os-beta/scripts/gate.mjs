#!/usr/bin/env node
// Hook for the beta. It holds a run to the steps that test runs skipped, and it records what a run did.
//
// UserPromptSubmit: a prompt that starts with the beta's command opens a run for the session. The reply
//                   context lists the runs that are still open in the project and says when a review is due.
// PreToolUse:       an edit is refused until the run has begun. A run begins, and each later stage opens, with
//                   `node <plugin>/scripts/gate.mjs begin --journey <name> --stage <playbook> --run <short-name>`.
//                   The begin command is refused until a task list call was seen.
// Stop:             a run that changed files may not end a turn without a current evidence report. While
//                   `deliver-units` still has units left, the run log must be current instead.
//                   After two refusals the turn may end, with a message to the user.
//
// The run's state is `.agent-os/evidence/<run>/run.json` in the main worktree, so a new session can resume it.
// A change is an edit tool call, or a difference in the git working tree of any worktree of the repository.
// When a run ends, one line goes to `~/.agent-os/runs.jsonl`.
// Claude Code and Codex both call this script and both read the same replies. A Codex payload carries turn_id.
//
// A session with no open run is never touched.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { check } from './evidence-report.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const playbooks = path.join(root, 'skills', 'work', 'playbooks')
const script = path.join(root, 'scripts', 'gate.mjs')
const COMMAND = /^[/$](agent-os-beta:)?work\b/
const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit', 'apply_patch'])
const SHELL_TOOLS = new Set(['Bash', 'PowerShell', 'shell', 'exec_command', 'local_shell'])
const isTaskTool = (name) => /^(TaskCreate|TaskUpdate|TodoWrite)$/.test(name ?? '') || /update_plan$/.test(name ?? '')
const STOP_BLOCK_LIMIT = 2
const REVIEW_AFTER = 5
const EVIDENCE = '.agent-os/evidence'
// Files that need a begun run and no evidence report: plans, and the policy files a lesson is recorded in.
const PLAN_PATHS = ['intents', 'CLAUDE.md', 'AGENTS.md']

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
const readJson = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}
const readState = (session) => readJson(stateFile(session))
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify(value, null, 1))
}
const writeState = (session, state) => writeJson(stateFile(session), state)

const allow = () => ({})
const deny = (reason) => ({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: `[agent-os-beta] ${reason}` } })

const HOW_TO_BEGIN = `Read the playbook file for the stage, then run: node "${script}" begin --journey <name> --stage <playbook> --run <short-name>. Add --baseline <path under ${EVIDENCE}> for a stage that needs one.`
const TASK_LIST_FIRST =
  'The playbook steps are not in the task list yet. Copy them into the task list tool, with the playbook path as the first item, then run the command again. If the host has no task list tool, add --no-task-list "<why>" to the command and say so in the reply.'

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

const flag = (command, name) => {
  // A bare value ends at a space or at the shell's own marks, so `--run name; next command` gives `name`.
  const match = command.match(new RegExp(`--${name}(?:[= ]+(?:"([^"]*)"|'([^']*)'|([^\\s;&|-][^\\s;&|]*)))?`))
  if (!match) return null
  return match[1] ?? match[2] ?? match[3] ?? true
}

// Reads a gate command from a shell line. Returns null for any other command.
export function parseCommand(command) {
  const found = command.match(/gate\.mjs["']?\s+(begin|resume|end|last-unit)(?![\w-])/)
  if (!found) return null
  const verb = found[1]
  const text = command.slice(found.index + found[0].length)
  const pick = (name) => {
    const value = flag(text, name)
    return typeof value === 'string' ? value : null
  }
  return { verb, journey: pick('journey'), stage: pick('stage'), run: pick('run'), baseline: pick('baseline'), noTaskList: pick('no-task-list') }
}

function git(cwd, args) {
  try {
    return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 })
  } catch {
    return null
  }
}

const slash = (file) => file.split(path.sep).join('/')
// Every worktree of the repository, the main one first. Outside a repository, the folder itself.
export function worktrees(cwd) {
  const list = (git(cwd, ['worktree', 'list', '--porcelain']) ?? '').split('\n').filter((line) => line.startsWith('worktree ')).map((line) => path.resolve(line.slice('worktree '.length).trim()))
  return list.length ? list : [path.resolve(cwd)]
}
const mainTop = (cwd) => worktrees(cwd)[0]
const evidenceRoot = (cwd) => path.join(mainTop(cwd), ...EVIDENCE.split('/'))
const runFile = (cwd, run) => path.join(evidenceRoot(cwd), run, 'run.json')

// One hash for the commit and the working tree of one worktree, with evidence and plans left out. null outside a repository.
export function treeStamp(cwd) {
  const top = git(cwd, ['rev-parse', '--show-toplevel'])?.trim()
  if (!top) return null
  const scope = ['--', ':(top)', ...[EVIDENCE, ...PLAN_PATHS].map((name) => `:(top,exclude)${name}`)]
  const status = (git(top, ['status', '--porcelain=v1', '-uall', '--no-renames', ...scope]) ?? '').split('\n').filter(Boolean)
  const hash = createHash('sha256')
  hash.update(git(top, ['rev-parse', 'HEAD']) ?? 'no commit')
  for (const line of status) {
    const stat = fs.statSync(path.join(top, line.slice(3).replace(/^"|"$/g, '')), { throwIfNoEntry: false })
    hash.update(`${line}:${stat?.size ?? 0}:${stat?.mtimeMs ?? 0}`)
  }
  return hash.digest('hex').slice(0, 16)
}

const stampAll = (cwd) => Object.fromEntries(worktrees(cwd).map((top) => [slash(top), treeStamp(top)]))
// True when any worktree differs from what the run saw when it opened. A worktree made later counts when it is not clean or sits on a new commit.
function treeChanged(state, cwd) {
  const before = state.stamps ?? {}
  const known = new Set(Object.values(before))
  for (const [top, stamp] of Object.entries(stampAll(cwd))) {
    if (stamp == null) continue
    if (top in before ? before[top] !== stamp : !known.has(stamp)) return true
  }
  return false
}

// The path as the file system spells it, also for a file that does not exist yet. On Windows a temp path can come in its short form.
function real(file) {
  let existing = path.resolve(file)
  const rest = []
  while (!fs.existsSync(existing) && path.dirname(existing) !== existing) {
    rest.unshift(path.basename(existing))
    existing = path.dirname(existing)
  }
  try {
    return path.join(fs.realpathSync.native(existing), ...rest)
  } catch {
    return path.resolve(file)
  }
}

// Where a path sits: in the evidence folder, among the plans, or outside the repository.
function place(file, cwd) {
  const target = real(path.resolve(cwd, file ?? ''))
  const top = worktrees(cwd).map(real).find((tree) => target === tree || target.startsWith(tree + path.sep))
  if (!top) return 'outside'
  const relative = slash(path.relative(top, target))
  if (relative.startsWith(`${EVIDENCE}/`)) return 'evidence'
  return PLAN_PATHS.some((name) => relative === name || relative.startsWith(`${name}/`)) ? 'plan' : 'code'
}

// The evidence folder ignores itself in git, so no commit carries a screenshot or a video.
function ignoreEvidence(cwd) {
  const file = path.join(evidenceRoot(cwd), '.gitignore')
  if (fs.existsSync(file)) return
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, `*${os.EOL}`)
}

// Says what is wrong with a gate command, or null. `run` is the run the session is on, when it has one.
export function judge(command, cwd, run = null) {
  if (command.verb === 'resume') {
    if (!command.run) return 'resume needs --run <short-name>.'
    return readJson(runFile(cwd, command.run)) ? null : `run "${command.run}" does not exist in this project.`
  }
  if (command.verb === 'last-unit') return run ? null : 'no run is open in this session.'
  if (command.verb === 'end') {
    if (!run) return 'no run is open in this session.'
    return readJson(runFile(cwd, run))?.paused ? 'this run is paused, and a paused run stays open. Do not end it. A new session goes on with it through the resume command.' : null
  }
  if (!command.journey) return `begin needs --journey <name>. The journeys are ${Object.keys(JOURNEYS).join(', ')}, and none when no journey fits.`
  if (command.journey !== 'none' && !JOURNEYS[command.journey]) return `journey "${command.journey}" does not exist. The journeys are ${Object.keys(JOURNEYS).join(', ')}, and none when no journey fits.`
  if (!command.stage) return 'begin needs --stage <playbook>.'
  if (command.stage !== 'none' && !fs.existsSync(path.join(playbooks, `${command.stage}.md`))) return `stage "${command.stage}" has no playbook file. Use a playbook from playbooks/README.md, or --stage none when none fits.`
  const fits = command.journey === 'none' || command.stage === 'none' || WAYS_TO_RUN.includes(command.stage) || JOURNEYS[command.journey].includes(command.stage)
  if (!fits) return `stage "${command.stage}" is not part of the journey "${command.journey}". Its stages are ${JOURNEYS[command.journey].join(', ')}.`
  const name = command.run ?? run
  if (!name) return 'begin needs --run <short-name> the first time. It names the evidence folder.'
  // A run that delivered units leaves that stage only with its run log written.
  const standing = readJson(runFile(cwd, name))
  if (standing && UNIT_STAGES.has(standing.stage) && command.stage !== standing.stage && !fs.existsSync(path.join(evidenceRoot(cwd), name, 'run-log.md'))) {
    return `this run delivered units and has no run log. Write one row per unit in ${EVIDENCE}/${name}/run-log.md first: the unit, its branch or commit, its check result, and the reviewer's status.`
  }
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) return `run name "${name}" must be lower case letters, digits, and hyphens.`
  if (!BASELINE_STAGES.has(command.stage)) return null
  if (!command.baseline) return `the stage "${command.stage}" needs --baseline <path>. Save the state before the change first: the failing reproduction, the first measurement, the pin, or the captures.`
  const target = path.resolve(cwd, command.baseline)
  if (!fs.existsSync(target)) return `baseline "${command.baseline}" does not exist. Capture it first.`
  const empty = fs.statSync(target).isDirectory() ? fs.readdirSync(target).length === 0 : fs.statSync(target).size === 0
  return empty ? `baseline "${command.baseline}" is empty. Capture it first.` : null
}

// Carries a gate command out on the session's state and the run's file.
function apply(session, state, command, cwd) {
  const now = new Date().toISOString()
  if (command.verb === 'end') return save(session, { ...state, ending: true })
  if (command.verb === 'last-unit') {
    writeJson(runFile(cwd, state.run), { ...readJson(runFile(cwd, state.run)), lastUnit: true })
    return state
  }
  const name = command.run ?? state.run
  const file = runFile(cwd, name)
  ignoreEvidence(cwd)
  const old = readJson(file) ?? { id: name, startedAt: now, stages: [], opened: [], subagents: [], stopRefusals: 0 }
  const stages = command.verb === 'resume' || old.stages.at(-1) === command.stage ? old.stages : [...old.stages, command.stage]
  // A pause or a pickup interrupts a run. It never replaces the journey and the stage the run stands at.
  const interrupts = JOURNEYS['the-work-is-interrupted'].includes(command.stage) && old.journey
  const run = command.verb === 'resume' ? { ...old, paused: false } : interrupts ? { ...old, stages, paused: command.stage === 'pause-safely' } : { ...old, journey: command.journey, stage: command.stage, stages, paused: false, baseline: command.baseline ?? old.baseline ?? null }
  writeJson(file, { ...run, open: true, worktrees: worktrees(cwd).map(slash) })
  return save(session, { ...state, phase: 'begun', run: name, ending: false })
}
function save(session, state) {
  writeState(session, state)
  return state
}

// The gate command leaves this file when the hook could not read the command's text, such as a
// path held in a shell variable. The hook picks it up at its next call.
const pendingFile = (cwd) => path.join(evidenceRoot(cwd), '.gate.json')
function takePending(session, state, cwd, input) {
  const file = pendingFile(cwd)
  if (!fs.existsSync(file)) return state
  const command = readJson(file)
  fs.rmSync(file, { force: true })
  if (!command || command.at < state.openedAt || judge(command, cwd, state.run)) return state
  // The hook already carried this command out when it could read the shell line.
  if (state.applied && parseCommand(state.applied)?.verb === command.verb && state.appliedAt > Date.parse(command.at) - 60000) return state
  const needsTasks = command.verb === 'begin' || command.verb === 'resume'
  if (needsTasks && !input.turn_id && !state.tasks && !command.noTaskList) return state
  return apply(session, state, command, cwd)
}

// Reads from the session's transcript which of the package's files the run opened and which subagents it started.
// A subagent's own tool calls sit in files beside the session's transcript, in Claude Code.
export function scanTranscript(file, since) {
  const opened = new Set()
  const subagents = []
  if (!file || !fs.existsSync(file)) return { opened: [], subagents, scope: 'unknown' }
  const full = /skills[\\/]+work[\\/]+((?:tools|playbooks|principles)[\\/]+[a-z-]+\.md)/g
  const bare = /(?:^|[\s"'`(])((?:tools|playbooks|principles)\/[a-z-]+\.md)/g
  const folder = path.join(path.dirname(file), path.basename(file, '.jsonl'), 'subagents')
  const sides = fs.existsSync(folder) ? fs.readdirSync(folder).filter((name) => name.endsWith('.jsonl')).map((name) => path.join(folder, name)) : []
  // The host writes the model each subagent really ran on in a file beside its transcript.
  const models = Object.fromEntries(
    (fs.existsSync(folder) ? fs.readdirSync(folder).filter((name) => name.endsWith('.meta.json')) : [])
      .map((name) => readJson(path.join(folder, name)))
      .filter((meta) => meta?.toolUseId)
      .map((meta) => [meta.toolUseId, meta.model]),
  )
  const background = new Set()
  const calls = new Set()
  for (const source of [file, ...sides]) {
    for (const line of fs.readFileSync(source, 'utf8').split('\n')) {
      if (!line.includes('tool_use') && !line.includes('task-notification')) continue
      const entry = readJson2(line)
      if (!entry || (since && entry.timestamp && entry.timestamp < since)) continue
      const content = entry.message?.content
      // A subagent that works in the background reports its end in a later message that names its call.
      for (const match of JSON.stringify(content ?? '').matchAll(/<tool-use-id>([\w-]+)<\/tool-use-id>/g)) background.delete(match[1])
      for (const part of Array.isArray(content) ? content : []) {
        if (part.type === 'tool_result' && source === file && JSON.stringify(part.content ?? '').includes('Async agent launched')) background.add(part.tool_use_id)
        if (part.type !== 'tool_use') continue
        // The host can write the same call twice in one transcript.
        if (part.id && calls.has(part.id)) continue
        if (part.id) calls.add(part.id)
        if (part.name === 'Agent' || part.name === 'Task') {
          // The brief names the role's file. The host's own agent type is the fallback.
          const role = String(part.input?.prompt ?? '').match(/workers[\\/]+(reader|builder|verifier|reviewer|judge)\.md/)?.[1] ?? part.input?.subagent_type ?? 'default'
          subagents.push({ role, model: models[part.id] ?? part.input?.model ?? 'default', named: Boolean(part.input?.model) })
          continue
        }
        const text = `${part.input?.file_path ?? ''} ${commandText(part.input)}`
        for (const match of text.matchAll(full)) opened.add(match[1].replace(/[\\/]+/g, '/'))
        // A shell line that moved into the entry's folder names the file with no folder in front.
        if (/skills[\\/]+work/.test(text)) for (const match of text.matchAll(bare)) opened.add(match[1])
      }
    }
  }
  // A Codex transcript has another shape. When nothing was read the Claude way, the paths are taken from the raw lines.
  if (!opened.size && !calls.size) for (const match of fs.readFileSync(file, 'utf8').matchAll(full)) opened.add(match[1].replace(/[\\/]+/g, '/'))
  return { opened: [...opened].sort(), subagents, scope: sides.length ? 'coordinator and subagents' : 'coordinator', working: background.size }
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

// Writes the run's one line in the log. A run that ends twice replaces its line.
function finish(session, state, cwd, input) {
  const file = runFile(cwd, state.run)
  const run = readJson(file)
  if (!run) return
  // The playbook is read before the stage begins, so the scan starts where the session opened the run.
  const seen = scanTranscript(input.transcript_path, state.openedAt)
  const closed = { ...run, ...seen, open: false, endedAt: new Date().toISOString() }
  writeJson(file, closed)
  const line = { kind: 'run', id: `${path.basename(mainTop(cwd))}/${run.id}`, project: path.basename(mainTop(cwd)), journey: run.journey, stages: run.stages, opened: seen.opened, subagents: seen.subagents, scope: seen.scope, stopRefusals: run.stopRefusals ?? 0, lessons: seen.opened.includes('tools/record-lesson.md') ? 1 : 0, endedAt: closed.endedAt }
  const lines = logLines().filter((old) => old.id !== line.id)
  fs.mkdirSync(path.dirname(logFile()), { recursive: true })
  fs.writeFileSync(logFile(), [...lines, line].map((item) => JSON.stringify(item)).join('\n') + '\n')
  writeState(session, { ...state, ending: false, ended: true })
}

function openRuns(cwd) {
  const folder = evidenceRoot(cwd)
  if (!fs.existsSync(folder)) return []
  return fs.readdirSync(folder).map((name) => readJson(path.join(folder, name, 'run.json'))).filter((run) => run?.open)
}

export function handle(input) {
  const session = input.session_id
  if (!session) return allow()
  const cwd = input.cwd ?? process.cwd()
  if (input.hook_event_name === 'UserPromptSubmit') {
    if (!COMMAND.test(String(input.prompt ?? '').trim())) return allow()
    writeState(session, { phase: 'open', openedAt: new Date().toISOString(), stamps: stampAll(cwd) })
    const open = openRuns(cwd).map((run) => `${run.id} (${run.journey}, stage ${run.stage})`)
    const resume = open.length ? ` Runs still open in this project: ${open.join(', ')}. To go on with one, run: node "${script}" resume --run <short-name>.` : ''
    const review = runsSinceReview() >= REVIEW_AFTER ? ` ${runsSinceReview()} runs have ended since the package was last reviewed. End your reply with one line that says a review is due. Start nothing for it yourself.` : ''
    return { hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: `[agent-os-beta] A run is open. Edits are refused until it has begun. ${HOW_TO_BEGIN}${resume}${review}` } }
  }
  const stored = readState(session)
  if (!stored) return allow()
  const state = takePending(session, stored, cwd, input)
  if (input.hook_event_name === 'Stop') return handleStop(input, state, cwd)
  if (input.hook_event_name !== 'PreToolUse') return allow()
  if (isTaskTool(input.tool_name)) {
    if (!state.tasks) writeState(session, { ...state, tasks: true })
    return allow()
  }
  if (SHELL_TOOLS.has(input.tool_name)) {
    const text = commandText(input.tool_input)
    const command = parseCommand(text)
    if (command) {
      const problem = judge(command, cwd, state.run)
      if (problem) return deny(problem)
      // The agent that begins the run owns the task list. Codex sends no hook call for its plan tool.
      const needsTasks = command.verb === 'begin' || command.verb === 'resume'
      if (needsTasks && !input.turn_id && !state.tasks && !command.noTaskList) return deny(TASK_LIST_FIRST)
      if (command.verb === 'end' && changed(state, cwd) && !reportIsCurrent(state, cwd)) return deny(`This run changed files and has no current evidence report. ${HOW_TO_REPORT}`)
      apply(session, { ...state, applied: text, appliedAt: Date.now() }, command, cwd)
      return allow()
    }
    // A shell command cannot be judged before it runs. The next call sees what the last one changed.
    const here = slash(path.resolve(git(cwd, ['rev-parse', '--show-toplevel'])?.trim() ?? cwd))
    if (state.phase === 'open' && !state.early && state.stamps?.[here] != null && treeStamp(cwd) !== state.stamps[here]) {
      writeState(session, { ...state, early: true })
      return deny(`A file changed before this run began. Undo that change, begin the run, then make the change again. ${HOW_TO_BEGIN}`)
    }
    return allow()
  }
  if (!EDIT_TOOLS.has(input.tool_name)) return allow()
  const places = editedPaths(input.tool_input).map((file) => place(file, cwd))
  if (places.length && places.every((where) => where === 'evidence')) return allow()
  if (state.phase !== 'begun') return deny(`This run has not begun, so no file may change yet. ${HOW_TO_BEGIN}`)
  if (places.length && places.every((where) => where !== 'code')) return allow()
  writeState(session, { ...state, edited: true, lastEditAt: Date.now() })
  return allow()
}

const HOW_TO_REPORT = `Follow playbooks/evidence-and-pr.md, then run: node "${path.join(root, 'scripts', 'evidence-report.mjs')}" ${EVIDENCE}/<run>. Give a claim the verdict INCONCLUSIVE when no check could run.`
const changed = (state, cwd) => Boolean(state.edited) || treeChanged(state, cwd)
function reportIsCurrent(state, cwd) {
  const folder = evidenceRoot(cwd)
  const names = state.run ? [state.run] : fs.existsSync(folder) ? fs.readdirSync(folder) : []
  return names.some((name) => {
    try {
      check(path.join(folder, name))
      return true
    } catch {
      return false
    }
  })
}

// A run that changed files may not end a turn without a report built from the code as it is now.
function handleStop(input, state, cwd) {
  const session = input.session_id
  const run = state.run ? readJson(runFile(cwd, state.run)) : null
  if (!changed(state, cwd) || run?.paused) {
    if (state.ending && run && !run.paused) finish(session, state, cwd, input)
    return allow()
  }
  // A turn may end while a subagent still works in the background. The rule is asked again when the next turn ends.
  const seen = scanTranscript(input.transcript_path, state.openedAt)
  if (seen.working) return allow()
  let missing = null
  if (run && UNIT_STAGES.has(run.stage) && !run.lastUnit) {
    const log = path.join(evidenceRoot(cwd), state.run, 'run-log.md')
    const written = fs.statSync(log, { throwIfNoEntry: false })?.mtimeMs ?? 0
    if (written < (state.lastEditAt ?? 1)) missing = `This run delivers several units and its run log is older than its last change. Write the unit, its branch, its check result, and the next step in ${EVIDENCE}/${state.run}/run-log.md. When the last unit is in, run: node "${script}" last-unit.`
  } else if (!reportIsCurrent(state, cwd)) {
    missing = `This run changed files and has no evidence report built from the code as it is now. ${HOW_TO_REPORT}`
    // A Codex transcript names a subagent start another way, so the rule holds in Claude Code only.
  } else if (!input.turn_id && unreviewed(seen)) {
    missing = 'This run changed files and no reviewer subagent was started. Start one whose brief opens with worker.md and workers/reviewer.md, per tools/check.md. Act on what it finds, then rebuild the report.'
  } else if (!input.turn_id && untidied(seen).length) {
    missing = `This run changed files and never opened ${untidied(seen).join(' and ')}. Read each one, run it on the change, then rebuild the report.`
  }
  if (!missing) {
    // The count is of refusals in a row. A stop that passes starts it again.
    const calm = state.stopBlocks ? save(session, { ...state, stopBlocks: 0 }) : state
    if (run && !(UNIT_STAGES.has(run.stage) && !run.lastUnit)) finish(session, calm, cwd, input)
    return allow()
  }
  const blocks = (state.stopBlocks ?? 0) + 1
  // After two refusals the turn may end, so a report that cannot be built never loops the session.
  // The count then starts again, so the next turn is held to the rule as well. The first real run was
  // released once and then ended 24 turns in a row with no report.
  writeState(session, { ...state, stopBlocks: blocks > STOP_BLOCK_LIMIT ? 0 : blocks })
  if (run) writeJson(runFile(cwd, state.run), { ...run, stopRefusals: (run.stopRefusals ?? 0) + 1 })
  if (blocks > STOP_BLOCK_LIMIT) {
    const early = state.early ? ' A file also changed before the run began.' : ''
    return { systemMessage: `[agent-os-beta] This run changed files and the turn ended without what the stop rule asks for.${early}` }
  }
  return { decision: 'block', reason: `[agent-os-beta] ${missing}` }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [mode, ...args] = process.argv.slice(2)
  const cwd = process.cwd()
  if (['begin', 'resume', 'end', 'last-unit'].includes(mode)) {
    const text = `gate.mjs ${mode} ${args.map((arg) => (/\s/.test(arg) ? `"${arg}"` : arg)).join(' ')}`
    const command = parseCommand(text)
    // The session's own run is not known here. The hook judges that part.
    const problem = mode === 'begin' || mode === 'resume' ? judge(command, cwd, command.run ?? 'unknown') : null
    if (problem) {
      console.error(`[agent-os-beta] ${problem}`)
      process.exitCode = 1
    } else {
      writeJson(pendingFile(cwd), { ...command, text, at: new Date().toISOString() })
      console.log(mode === 'begin' ? 'stage begun. Keep the task list current and continue.' : `${mode} noted.`)
    }
  } else if (mode === 'review') {
    fs.mkdirSync(path.dirname(logFile()), { recursive: true })
    fs.appendFileSync(logFile(), `${JSON.stringify({ kind: 'review', at: new Date().toISOString() })}\n`)
    console.log('review noted.')
  } else if (mode === 'status') {
    const open = openRuns(cwd)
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
    console.error('usage: gate.mjs hook | begin --journey <name> --stage <playbook> --run <short-name> [--baseline <path>] | resume --run <short-name> | last-unit | end | review | status')
    process.exitCode = 2
  }
}
