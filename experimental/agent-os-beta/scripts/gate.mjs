#!/usr/bin/env node
// Hook for the beta. It holds a run to the steps that test runs skipped.
//
// UserPromptSubmit: a prompt that starts with the beta's command opens a run for the session.
// PreToolUse:       an edit is refused until the run has begun. The run begins when the agent runs
//                   `node <plugin>/scripts/gate.mjs begin --playbook <name> --baseline <path | none:<reason>>`.
//                   The hook sees that command and records it, so the script needs no session id.
//                   The begin command is refused once when no task list call was seen.
// Stop:             a run that changed files may not end without a current evidence report.
//                   After two refusals it may end, with a message to the user.
//
// A change is seen two ways: an edit tool call, and a difference in the git working tree since the
// run opened. The second catches a file changed by a shell command.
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
const COMMAND = /^[/$](agent-os-beta:)?work\b/
const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit', 'apply_patch'])
const SHELL_TOOLS = new Set(['Bash', 'PowerShell', 'shell', 'exec_command', 'local_shell'])
const TASK_TOOLS = new Set(['TaskCreate', 'TaskUpdate', 'TodoWrite', 'update_plan'])
const STOP_BLOCK_LIMIT = 2
const EVIDENCE = '.agent-os/evidence'
// Files that need a begun run and no evidence report: plans, and the policy files a lesson is recorded in.
const PLAN_PATHS = ['intents', 'CLAUDE.md', 'AGENTS.md']

const stateDir = () => process.env.AGENT_OS_BETA_STATE ?? path.join(os.tmpdir(), 'agent-os-beta')
const stateFile = (session) => path.join(stateDir(), `${String(session).replace(/[^\w-]/g, '_')}.json`)
const readState = (session) => (fs.existsSync(stateFile(session)) ? JSON.parse(fs.readFileSync(stateFile(session), 'utf8')) : null)
function writeState(session, state) {
  fs.mkdirSync(stateDir(), { recursive: true })
  fs.writeFileSync(stateFile(session), JSON.stringify(state))
}

const allow = () => ({})
const deny = (reason) => ({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } })

const HOW_TO_BEGIN = `Read the playbook file, then run: node "${path.join(root, 'scripts', 'gate.mjs')}" begin --playbook <name> --baseline <path under ${EVIDENCE} | none:<reason>>`
const TASK_LIST_FIRST =
  '[agent-os-beta] The playbook steps are not in the task list yet. Copy them into the task list tool, with the playbook path as the first item, then run the begin command again. If there is no task list tool, run the begin command again and say so in the reply.'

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

// Reads `--playbook x --baseline y` from a begin command. Returns null for any other command.
export function parseBegin(command) {
  if (!/gate\.mjs["']?\s+begin\b/.test(command)) return null
  const playbook = command.match(/--playbook[= ]+["']?([a-z][a-z-]*)["']?/)?.[1] ?? null
  const baseline = command.match(/--baseline[= ]+(?:"([^"]+)"|'([^']+)'|(\S+))/)
  return { playbook, baseline: baseline ? (baseline[1] ?? baseline[2] ?? baseline[3]) : null }
}

export function checkBegin(begin, cwd) {
  if (!begin.playbook) return 'begin needs --playbook <name>.'
  if (begin.playbook !== 'none' && !fs.existsSync(path.join(playbooks, `${begin.playbook}.md`))) {
    return `playbook "${begin.playbook}" has no file. Use a playbook from playbooks/README.md, or --playbook none when none fits.`
  }
  if (!begin.baseline) return 'begin needs --baseline <path | none:<reason>>.'
  if (begin.baseline.startsWith('none:')) return begin.baseline.length > 'none:'.length + 2 ? null : 'give the reason after none:, such as none:the behavior is new.'
  const target = path.resolve(cwd, begin.baseline)
  if (!fs.existsSync(target)) return `baseline "${begin.baseline}" does not exist. Capture it first.`
  const empty = fs.statSync(target).isDirectory() ? fs.readdirSync(target).length === 0 : fs.statSync(target).size === 0
  return empty ? `baseline "${begin.baseline}" is empty. Capture it first.` : null
}

const relative = (file, cwd) => path.relative(cwd, path.resolve(cwd, file ?? '')).split(path.sep).join('/')
const insideEvidence = (file, cwd) => relative(file, cwd).startsWith(`${EVIDENCE}/`)
// A file outside the project, such as the user's personal-mode file, is not the project's code.
function insidePlans(file, cwd) {
  const target = relative(file, cwd)
  return target.startsWith('../') || path.isAbsolute(target) || PLAN_PATHS.some((name) => target === name || target.startsWith(`${name}/`))
}

function git(cwd, args) {
  try {
    return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 })
  } catch {
    return null
  }
}

// One hash for the commit and the working tree, with evidence and plans left out. null outside a git repository.
export function treeStamp(cwd) {
  const top = git(cwd, ['rev-parse', '--show-toplevel'])?.trim()
  if (!top) return null
  const scope = ['--', ':(top)', ...[EVIDENCE, ...PLAN_PATHS].map((name) => `:(top,exclude)${name}`)]
  const untracked = (git(cwd, ['ls-files', '--others', '--exclude-standard', '--full-name', ...scope]) ?? '').split('\n').filter(Boolean)
  const hash = createHash('sha256')
  hash.update(git(cwd, ['rev-parse', 'HEAD']) ?? 'no commit')
  hash.update(git(cwd, ['diff', 'HEAD', ...scope]) ?? git(cwd, ['diff', ...scope]) ?? '')
  for (const name of untracked) {
    const stat = fs.statSync(path.join(top, name), { throwIfNoEntry: false })
    hash.update(`${name}:${stat?.size ?? 0}:${stat?.mtimeMs ?? 0}`)
  }
  return hash.digest('hex').slice(0, 16)
}

// The begin command leaves this file when the hook could not read the command's text, such as a
// path held in a shell variable. The hook picks it up at its next call.
const pendingFile = (cwd) => path.join(git(cwd, ['rev-parse', '--show-toplevel'])?.trim() || cwd, ...EVIDENCE.split('/'), '.begin.json')

function takePending(session, state, cwd) {
  const file = pendingFile(cwd)
  if (!fs.existsSync(file)) return state
  let begin = null
  try {
    begin = JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {}
  fs.rmSync(file, { force: true })
  if (state.phase !== 'open' || !begin || begin.at < state.openedAt || checkBegin(begin, cwd)) return state
  const begun = { ...state, phase: 'begun', playbook: begin.playbook, baseline: begin.baseline }
  writeState(session, begun)
  return begun
}

const treeChanged = (state, cwd) => state.stamp != null && treeStamp(cwd) !== state.stamp

export function handle(input) {
  const session = input.session_id
  if (!session) return allow()
  const cwd = input.cwd ?? process.cwd()
  if (input.hook_event_name === 'UserPromptSubmit') {
    if (!COMMAND.test(String(input.prompt ?? '').trim())) return allow()
    writeState(session, { phase: 'open', openedAt: new Date().toISOString(), stamp: treeStamp(cwd) })
    return { hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: `[agent-os-beta] A run is open. Edits are refused until it has begun. ${HOW_TO_BEGIN}` } }
  }
  const stored = readState(session)
  if (!stored) return allow()
  const state = takePending(session, stored, cwd)
  if (input.hook_event_name === 'Stop') return handleStop(input, state, cwd)
  if (input.hook_event_name !== 'PreToolUse') return allow()
  if (TASK_TOOLS.has(input.tool_name)) {
    if (!state.tasks) writeState(session, { ...state, tasks: true })
    return allow()
  }
  if (SHELL_TOOLS.has(input.tool_name)) {
    const begin = parseBegin(commandText(input.tool_input))
    if (begin) {
      const problem = checkBegin(begin, cwd)
      if (problem) return deny(`[agent-os-beta] ${problem}`)
      // The agent that begins the run owns the task list. A subagent that edits does not.
      // Codex sends no hook call for its plan tool, so the hook cannot see a task list there.
      if (!input.turn_id && !state.tasks && !state.taskNudged) {
        writeState(session, { ...state, taskNudged: true })
        return deny(TASK_LIST_FIRST)
      }
      writeState(session, { ...state, phase: 'begun', playbook: begin.playbook, baseline: begin.baseline })
      return allow()
    }
    // A shell command cannot be judged before it runs. The next call sees what the last one changed.
    if (state.phase === 'open' && !state.early && treeChanged(state, cwd)) {
      writeState(session, { ...state, early: true })
      return deny(`[agent-os-beta] A file changed before this run began. Undo that change, capture the baseline, and begin the run. Then make the change again. ${HOW_TO_BEGIN}`)
    }
    return allow()
  }
  if (!EDIT_TOOLS.has(input.tool_name)) return allow()
  const files = editedPaths(input.tool_input)
  if (files.length && files.every((file) => insideEvidence(file, cwd))) return allow()
  if (state.phase !== 'begun') return deny(`[agent-os-beta] This run has not begun, so no file may change yet. ${HOW_TO_BEGIN}`)
  if (files.length && files.every((file) => insidePlans(file, cwd) || insideEvidence(file, cwd))) return allow()
  if (!state.edited) writeState(session, { ...state, edited: true })
  return allow()
}

// A run that changed files may not end without a report built from the code as it is now.
function handleStop(input, state, cwd) {
  const session = input.session_id
  if (!state.edited && !treeChanged(state, cwd)) return allow()
  const evidence = path.join(cwd, ...EVIDENCE.split('/'))
  const folders = fs.existsSync(evidence) ? fs.readdirSync(evidence).map((name) => path.join(evidence, name)) : []
  const current = folders.some((folder) => {
    try {
      check(folder)
      return true
    } catch {
      return false
    }
  })
  if (current) return allow()
  const blocks = (state.stopBlocks ?? 0) + 1
  writeState(session, { ...state, stopBlocks: blocks })
  // After two refusals the turn may end, so a report that cannot be built never loops the session.
  if (blocks > STOP_BLOCK_LIMIT) {
    const early = state.early ? ' A file also changed before the run began, so the baseline may be wrong.' : ''
    return { systemMessage: `[agent-os-beta] This run changed files and has no current evidence report. It ended without one.${early}` }
  }
  return {
    decision: 'block',
    reason: `[agent-os-beta] This run changed files and has no evidence report built from the code as it is now. Follow playbooks/evidence-and-pr.md, then run: node "${path.join(root, 'scripts', 'evidence-report.mjs')}" ${EVIDENCE}/<short-name>. Give a claim the verdict INCONCLUSIVE when no check could run.`,
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [mode] = process.argv.slice(2)
  if (mode === 'begin') {
    const args = process.argv.slice(3)
    const value = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : args.find((arg) => arg.startsWith(`${name}=`))?.slice(name.length + 1)) ?? null
    const begin = { playbook: value('--playbook'), baseline: value('--baseline'), at: new Date().toISOString() }
    const problem = checkBegin(begin, process.cwd())
    if (problem) {
      console.error(`[agent-os-beta] ${problem}`)
      process.exitCode = 1
    } else {
      const file = pendingFile(process.cwd())
      fs.mkdirSync(path.dirname(file), { recursive: true })
      fs.writeFileSync(file, JSON.stringify(begin))
      console.log('run begun. Copy the playbook steps into the task list and continue.')
    }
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
    console.error('usage: gate.mjs hook | begin --playbook <name> --baseline <path | none:<reason>>')
    process.exitCode = 2
  }
}
