import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { decisionPath } from './user-decisions.mjs'
import { readJson, readState, runFile, stateDir, stateFile, writeJson } from './gate-store.mjs'
import { slash } from './run-folder.mjs'
import { parseCommand, sameCommand } from './gate-command.mjs'

const hosts = new Set(['claude', 'codex', 'gemini'])
const lifetime = 10 * 60 * 1000

// Preserve Claude's existing UUID filenames. Reserve the other hosts' prefixes.
export function identity(host, id) {
  if (!hosts.has(host) || typeof id !== 'string' || !/^[\w-]{1,128}$/.test(id) || /^(?:pending|codex|gemini)-/.test(id) && host === 'claude') return null
  return host === 'claude' ? id : host + '-' + id
}

export function shellIdentity(env = process.env) {
  const { AGENT_OS_BETA_SESSION: explicit, AGENT_OS_BETA_HOST: host, CLAUDE_CODE_SESSION_ID: claude, CODEX_THREAD_ID: codex } = env
  if (claude && codex) return null
  const native = codex ? 'codex' : claude ? 'claude' : null
  if (native && (host && native !== host || explicit && explicit !== (codex || claude))) return null
  return identity(native ?? host, codex || claude || explicit)
}

export function sessionError(session, state) {
  if (!session || !state?.binding || state.owner !== session) return 'No matching beta session. Check the prompt hook and host session ID before continuing.'
  return null
}

const pendingFile = (session) => path.join(stateDir(), 'requests', session + '.json')
const fresh = (command, state) => command?.binding === state.binding && command.owner === state.owner &&
  command.top === slash(state.home) && Date.now() - Date.parse(command.at) <= lifetime

export function pending(session, state) {
  const command = readJson(pendingFile(session))
  return command && fresh(command, state) ? command : null
}

// Publish a whole request without overwriting another invocation in this session.
export function enqueue(session, state, command, cwd) {
  const file = pendingFile(session)
  const requestId = randomUUID()
  const draft = file + '.' + requestId
  writeJson(draft, { ...command, requestId, owner: session, binding: state.binding, cwd, top: slash(state.home), at: new Date().toISOString() })
  try {
    fs.linkSync(draft, file)
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
    return 'This session already has a pending gate request. Wait for its hook before retrying.'
  } finally {
    fs.rmSync(draft, { force: true })
  }
  return null
}

export function takeRequest(session, state) {
  const file = pendingFile(session)
  const claimed = file + '.' + randomUUID()
  try {
    fs.renameSync(file, claimed)
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
  try {
    const command = readJson(claimed)
    return command && fresh(command, state) ? command : null
  } finally {
    fs.rmSync(claimed, { force: true })
  }
}

export function registration(session, state, name, stage) {
  if (sessionError(session, state) || state.run !== name || pending(session, state)) return null
  const run = readJson(runFile(state.home, name))
  if (run?.compactedAt) return null
  const receipt = run?.hookReceipt
  if (!run?.open || receipt?.stage !== stage || receipt.owner !== session || receipt.host !== state.host ||
      !state.requestId || receipt.requestId !== state.requestId) return null
  return receipt
}

export function alreadyApplied(state, command) {
  if (!state?.applied || !sameCommand(parseCommand(state.applied), command) || Date.now() - state.appliedAt >= 60000) return false
  if (command.verb === 'end' || command.verb === 'last-unit') return true
  const name = command.run ?? state.run
  const stage = command.stage ?? readJson(runFile(state.home, name))?.stage
  const receipt = registration(state.owner, state, name, stage)
  if (!receipt) return false
  // Only the CLI invocation paired with the hook may reuse its already-applied result.
  const file = path.join(stateDir(), 'acknowledged', receipt.requestId)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  try {
    fs.writeFileSync(file, '', { flag: 'wx' })
    return true
  } catch (error) {
    if (error.code === 'EEXIST') return false
    throw error
  }
}

export function runConflict(command, state, run) {
  if (run?.compactedAt) return 'This run was compacted. Start a new run.'
  const receipt = run?.hookReceipt
  if (!receipt?.owner) return null
  const continuing = state.requestId === receipt.requestId || state.phase === 'open' && state.initialGoal && state.initialGoal === run.goal
  if (receipt.owner === state.owner && continuing) return null
  if (command.verb !== 'resume') return 'This run belongs to another session. Choose a unique run name or explicitly resume a released run.'
  const previous = readState(receipt.owner)
  const modified = fs.statSync(stateFile(receipt.owner), { throwIfNoEntry: false })?.mtimeMs
  if (run.open && !run.paused && previous?.requestId === receipt.requestId && !previous.closed && !previous.ended && Date.now() - modified < 3600000) {
    return 'Another session is active on this run. Pause it there before resuming here.'
  }
  return null
}

// The decision and first write must see the same owner even when two hosts start at once.
export function registerRun(home, name, command, state, apply) {
  return withRunLock(home, name, () => {
    const run = readJson(runFile(home, name))
    if (command.verb === 'resume' && !run) return { problem: 'Run no longer exists.' }
    const problem = runConflict(command, state, run)
    return problem ? { problem } : { state: apply() }
  })
}

export function withRunLock(home, name, apply) {
  const file = runFile(home, name)
  const lock = decisionPath(stateDir(), file) + '.register'
  fs.mkdirSync(path.dirname(lock), { recursive: true })
  try {
    fs.mkdirSync(lock)
  } catch (error) {
    if (error.code === 'EEXIST') return { problem: 'Another hook is registering this run. Retry the command.' }
    throw error
  }
  try {
    return apply()
  } finally {
    fs.rmdirSync(lock)
  }
}

export function superseded(state) {
  if (!state?.run || !state.requestId) return false
  const run = readJson(runFile(state.home, state.run))
  const receipt = run?.hookReceipt
  return run?.compactedAt || (state.ended && !run) || (receipt?.owner && receipt.owner !== state.owner)
}
