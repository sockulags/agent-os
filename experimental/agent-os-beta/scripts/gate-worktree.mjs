import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { readJson, readState, runFile, stateDir, stateFile, writeJson } from './gate-store.mjs'
import { real } from './run-folder.mjs'

const leaseFile = top => {
  const name = real(top)
  const key = createHash('sha256').update(process.platform === 'win32' ? name.toLowerCase() : name).digest('hex')
  return path.join(stateDir(), 'worktrees', key + '.json')
}

export function occupied(top, state) {
  const lease = readJson(leaseFile(top))
  if (!lease || lease.owner === state.owner && lease.binding === state.binding) return false
  const other = readState(lease.owner)
  if (!other || other.binding !== lease.binding || other.closed || other.ended) return false
  const run = other.home && other.run && readJson(runFile(other.home, other.run))
  if (run && (!run.open || run.paused || run.hookReceipt?.owner && run.hookReceipt.owner !== lease.owner)) return false
  const file = fs.statSync(stateFile(lease.owner), { throwIfNoEntry: false })
  return file && Date.now() - file.mtimeMs < 60 * 60 * 1000
}

// Serialize only the lease update. The session state is the heartbeat and releases a stale lease.
export function claimTree(top, state) {
  if (!top || !state.binding || !fs.existsSync(path.join(top, '.git'))) return null
  const file = leaseFile(top)
  const lock = file + '.lock'
  const problem = 'Another session is using ' + top + '. Use a separate Git worktree for this task and run commands from there.'
  fs.mkdirSync(path.dirname(file), { recursive: true })
  try {
    fs.mkdirSync(lock)
  } catch (error) {
    if (error.code === 'EEXIST') return problem
    throw error
  }
  try {
    if (occupied(top, state)) return problem
    writeJson(file, { owner: state.owner, binding: state.binding })
    return null
  } finally {
    fs.rmdirSync(lock)
  }
}

export function shellAccess(text, here, named, state) {
  if (/^\s*git\s+(?:worktree\s+(?:add|list)|status|log|diff|show|rev-parse)\b[^;&|<>\r\n`$]*$/.test(text)) return null
  if (/^\s*node\s+(?:"[^"]*gate\.mjs"|\S*gate\.mjs)\s+(?:receipt|status)\b[^;&|<>\r\n`$]*$/.test(text)) return null
  // Claude's shell changes directory in the command itself. Only a literal worktree root
  // with no following command or with && makes a failed directory change safe.
  const cd = text.match(/^\s*(?:cd|Set-Location(?:\s+-LiteralPath)?)\s+(?:"([^"`$]+)"|'([^']+)'|([^\s;&|<>`$]+))\s*(?:&&|$)/i)
  const target = cd && (cd[1] ?? cd[2] ?? cd[3])
  const destination = target && state.trees.list.find(tree => {
    const absolute = process.platform === 'win32' ? target.replace(/^\/([a-z])\//i, '$1:/') : target
    return path.isAbsolute(absolute) && real(absolute) === real(tree)
  })
  if (destination && !named.includes(destination)) named.push(destination)
  for (const tree of new Set([destination || here, ...named])) {
    const problem = claimTree(tree, state)
    if (problem) return problem
  }
  return null
}

export function initialLease(top) {
  return top ? { top, binding: readJson(leaseFile(top))?.binding } : null
}

// A different session may have written and paused between the prompt and the first tool call.
export function discardForeignStamp(state) {
  const opening = state.opening
  if (state.phase !== 'open' || !opening) return state
  const current = initialLease(opening.top)
  if (current.binding === opening.binding || current.binding === state.binding) return state
  const key = opening.top.split(path.sep).join('/')
  const stamps = { ...state.stamps }
  delete stamps[key]
  return { ...state, opening: null, stamps, touched: state.touched.filter(top => top !== key) }
}
