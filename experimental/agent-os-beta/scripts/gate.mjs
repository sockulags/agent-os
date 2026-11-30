#!/usr/bin/env node
// Hook for the beta. It holds a run to the two steps that three test runs skipped:
// pick a playbook and record the baseline before the first edit.
//
// UserPromptSubmit: a prompt that starts with the beta's command opens a run for the session.
// PreToolUse:       an edit is refused until the run has begun. The run begins when the agent runs
//                   `node <plugin>/scripts/gate.mjs begin --playbook <name> --baseline <path | none:<reason>>`.
//                   The hook sees that command and records it, so the script needs no session id.
//
// Stop:             a run that changed files may not end without a current evidence report.
//                   After two refusals it may end, with a message to the user.
//
// A session with no open run is never touched.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { check } from './evidence-report.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const playbooks = path.join(root, 'skills', 'work', 'playbooks')
const COMMAND = /^\/(agent-os-beta:)?work\b/
const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])
const STOP_BLOCK_LIMIT = 2

const stateDir = () => process.env.AGENT_OS_BETA_STATE ?? path.join(os.tmpdir(), 'agent-os-beta')
const stateFile = (session) => path.join(stateDir(), `${String(session).replace(/[^\w-]/g, '_')}.json`)
const readState = (session) => (fs.existsSync(stateFile(session)) ? JSON.parse(fs.readFileSync(stateFile(session), 'utf8')) : null)
function writeState(session, state) {
  fs.mkdirSync(stateDir(), { recursive: true })
  fs.writeFileSync(stateFile(session), JSON.stringify(state))
}

const allow = () => ({})
const deny = (reason) => ({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } })

const HOW_TO_BEGIN = `Read the playbook file, then run: node "${path.join(root, 'scripts', 'gate.mjs')}" begin --playbook <name> --baseline <path under .agent-os/evidence | none:<reason>>`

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
    return `playbook "${begin.playbook}" has no file. Use a playbook from playbooks/README.md that is built or written, or --playbook none for a planned one.`
  }
  if (!begin.baseline) return 'begin needs --baseline <path | none:<reason>>.'
  if (begin.baseline.startsWith('none:')) return begin.baseline.length > 'none:'.length + 2 ? null : 'give the reason after none:, such as none:the behavior is new.'
  const target = path.resolve(cwd, begin.baseline)
  if (!fs.existsSync(target)) return `baseline "${begin.baseline}" does not exist. Capture it first.`
  const empty = fs.statSync(target).isDirectory() ? fs.readdirSync(target).length === 0 : fs.statSync(target).size === 0
  return empty ? `baseline "${begin.baseline}" is empty. Capture it first.` : null
}

const insideEvidence = (file, cwd) => path.relative(cwd, path.resolve(cwd, file ?? '')).split(path.sep).join('/').startsWith('.agent-os/evidence/')
// Planning files under intents/ need a begun run, and they need no evidence report.
const insidePlans = (file, cwd) => path.relative(cwd, path.resolve(cwd, file ?? '')).split(path.sep).join('/').startsWith('intents/')

export function handle(input) {
  const session = input.session_id
  if (!session) return allow()
  if (input.hook_event_name === 'UserPromptSubmit') {
    if (!COMMAND.test(String(input.prompt ?? '').trim())) return allow()
    writeState(session, { phase: 'open', openedAt: new Date().toISOString() })
    return { hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: `[agent-os-beta] A run is open. Edits are refused until it has begun. ${HOW_TO_BEGIN}` } }
  }
  const state = readState(session)
  if (!state) return allow()
  if (input.hook_event_name === 'Stop') return handleStop(input, state)
  if (input.hook_event_name !== 'PreToolUse') return allow()
  const cwd = input.cwd ?? process.cwd()
  if (input.tool_name === 'Bash' || input.tool_name === 'PowerShell') {
    const begin = parseBegin(String(input.tool_input?.command ?? ''))
    if (!begin) return allow()
    const problem = checkBegin(begin, cwd)
    if (problem) return deny(`[agent-os-beta] ${problem}`)
    writeState(session, { ...state, phase: 'begun', playbook: begin.playbook, baseline: begin.baseline })
    return allow()
  }
  if (!EDIT_TOOLS.has(input.tool_name)) return allow()
  const file = input.tool_input?.file_path ?? input.tool_input?.notebook_path
  if (insideEvidence(file, cwd)) return allow()
  if (state.phase === 'begun') {
    if (insidePlans(file, cwd)) return allow()
    if (!state.edited) writeState(session, { ...state, edited: true })
    return allow()
  }
  return deny(`[agent-os-beta] This run has not begun, so no file may change yet. ${HOW_TO_BEGIN}`)
}

// A run that changed files may not end without a report built from the code as it is now.
function handleStop(input, state) {
  const session = input.session_id
  if (!state.edited) return allow()
  const cwd = input.cwd ?? process.cwd()
  const evidence = path.join(cwd, '.agent-os', 'evidence')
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
    return { systemMessage: '[agent-os-beta] This run changed files and has no current evidence report. It ended without one.' }
  }
  return {
    decision: 'block',
    reason: `[agent-os-beta] This run changed files and has no evidence report built from the code as it is now. Follow playbooks/evidence-and-pr.md, then run: node "${path.join(root, 'scripts', 'evidence-report.mjs')}" .agent-os/evidence/<short-name>. Give a claim the verdict INCONCLUSIVE when no check could run.`,
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [mode] = process.argv.slice(2)
  if (mode === 'begin') {
    // The hook has already checked and recorded this command. This line is what the agent sees.
    console.log('run begun. Copy the playbook steps into the task list and continue.')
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
