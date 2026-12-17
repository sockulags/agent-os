import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { folderOf, readRaw, runFile, stateDir } from './gate-store.mjs'
import { real } from './run-folder.mjs'

export const DAY = 86400000
export const defaults = Object.freeze({
  enabled: true, fullDays: 14, failedDays: 30, readOnlyDays: 7, historyDays: 90, cleanupIntervalHours: 24,
})

export function policy() {
  const file = path.join(os.homedir(), '.agent-os', 'config.json')
  if (!fs.statSync(file, { throwIfNoEntry: false })) return defaults
  const config = JSON.parse(fs.readFileSync(file, 'utf8'))
  if (!config || typeof config !== 'object' || Array.isArray(config)) throw Error('Invalid configuration')
  const rules = Object.hasOwn(config, 'retention') ? config.retention : {}
  if (!rules || typeof rules !== 'object' || Array.isArray(rules)) throw Error('Invalid retention settings')
  for (const [key, value] of Object.entries(rules)) {
    if (!Object.hasOwn(defaults, key) || (key === 'enabled' ? typeof value !== 'boolean' : !Number.isSafeInteger(value) || value < 1)) {
      throw Error('Invalid retention setting: ' + key)
    }
  }
  const settings = { ...defaults, ...rules }
  if (settings.historyDays < Math.max(settings.fullDays, settings.failedDays)) throw Error('historyDays must cover fullDays and failedDays')
  return settings
}

export const validName = name => typeof name === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(name)
export const metaFile = (home, name) => path.join(folderOf(home, name), 'retention.json')

// Keep pin and delivery changes independent of hooks that replace run.json.
export function replace(file, content) {
  const draft = file + '.' + randomUUID()
  fs.writeFileSync(draft, content, { flag: 'wx', mode: 0o600 })
  try {
    fs.renameSync(draft, file)
  } finally {
    fs.rmSync(draft, { force: true })
  }
}

export function startRetention(home, run) {
  const file = metaFile(home, run.id)
  const data = { version: 1, startedAt: run.startedAt, pinned: false, delivery: 'local' }
  try {
    fs.writeFileSync(file, JSON.stringify(data), { flag: 'wx', mode: 0o600 })
  } catch {
    // Missing ownership metadata keeps this run out of cleanup.
  }
}

const instant = text => typeof text === 'string' && Number.isFinite(Date.parse(text)) && new Date(text).toISOString() === text
const failed = new Set(['BLOCKED', 'INTERRUPTED', 'NOT VERIFIED'])
const keep = reason => ({ action: 'keep', reason })

export function decide(run, meta, settings, now) {
  if (!meta) return keep('legacy or missing retention data')
  if (meta.version !== 1 || meta.startedAt !== run.startedAt || typeof meta.pinned !== 'boolean') return keep('unknown retention data')
  if (meta.pinned) return keep('pinned')
  if (run.paused !== false || run.open !== false) return keep(run.paused ? 'paused' : 'active or unknown')
  if (run.pullRequest != null || !['local', 'merged', 'closed'].includes(meta.delivery)) return keep('pending or unknown delivery')
  if (meta.delivery === 'local' ? meta.pr != null : !Number.isSafeInteger(meta.pr) || meta.pr < 1) return keep('inconsistent PR')
  if (run.closedBy !== undefined && (!['user', 'close'].includes(run.closedBy) || !instant(run.closedAt))) return keep('unknown closure')
  if (run.closedBy === 'user' && !failed.has(run.outcome)) return keep('inconsistent closure')
  if (!instant(run.startedAt) || !instant(run.endedAt) || run.startedAt > run.endedAt ||
      (run.closedAt !== undefined && (!instant(run.closedAt) || run.closedAt < run.startedAt)) ||
      (run.compactedAt !== undefined && !instant(run.compactedAt)) ||
      !run.hookReceipt?.requestId || !run.hookReceipt.owner || !Array.isArray(run.stages)) return keep('incomplete run')
  const age = (now - Math.max(Date.parse(run.endedAt), Date.parse(run.closedAt ?? run.endedAt))) / DAY
  if (age < 0) return keep('future date')
  if (run.outcome === 'NO CHANGE') {
    if (run.changed?.length || run.compactedAt) return keep('inconsistent read-only run')
    return age >= settings.readOnlyDays ? { action: 'delete' } : keep('recent')
  }
  if (run.outcome !== 'VERIFIED' && !failed.has(run.outcome)) return keep('unknown outcome')
  if (age >= settings.historyDays) return { action: 'delete' }
  const days = failed.has(run.outcome) ? settings.failedDays : settings.fullDays
  if (age >= days && !run.compactedAt) return { action: 'compact' }
  return keep(run.compactedAt ? 'compact history' : 'recent')
}

// A request can be waiting for the next hook before it has acquired the registration lock.
export function sessions(home, now) {
  const held = new Set()
  const expired = []
  const dir = stateDir()
  const list = folder => fs.existsSync(folder) ? fs.readdirSync(folder).filter(f => /^[\w-]+\.json$/.test(f)) : []
  for (const item of list(dir)) {
    const file = path.join(dir, item)
    const stat = fs.lstatSync(file)
    if (!stat.isFile()) continue
    const state = readRaw(file)
    if (typeof state?.home !== 'string' || real(state.home) !== real(home) || !state.run) continue
    const age = now - stat.mtimeMs
    if (state.closed !== true && (state.ended !== true || age < 3600000)) held.add(state.run)
    if (state.ended === true && age >= DAY && item === state.owner + '.json' &&
        state.binding && validName(state.run)) {
      const run = readRaw(runFile(home, state.run))
      if (run?.open === false && !run.paused && readRaw(metaFile(home, state.run))?.startedAt === run.startedAt) {
        expired.push({ file, stat, name: state.run, closed: state.closed === true })
      }
    }
  }
  const requests = path.join(dir, 'requests')
  for (const item of list(requests)) {
    const file = path.join(requests, item)
    if (now - fs.lstatSync(file).mtimeMs > 600000) continue
    const request = readRaw(file)
    if (request?.run) held.add(request.run)
  }
  return { held, expired }
}
