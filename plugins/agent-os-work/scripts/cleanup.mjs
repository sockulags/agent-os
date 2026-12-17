import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { evidenceAt, folderOf, readJson, readRaw, runFile, stateDir } from './gate-store.mjs'
import { withRunLock } from './gate-session.mjs'
import { decisionPath } from './user-decisions.mjs'
import { EVIDENCE, git, mainTop, real } from './run-folder.mjs'
import { decide, metaFile, policy, replace, sessions, validName } from './retention.mjs'

const stamp = home => path.join(evidenceAt(home), '.cleanup.json')
const lock = home => path.join(evidenceAt(home), '.cleanup.lock')
const exists = file => fs.lstatSync(file, { throwIfNoEntry: false })
const history = new Set(['run.json', 'retention.json', 'decisions.tsv', 'summary.md'])
const receipts = new Set(['evidence.json', 'report.html', 'run-log.md', 'resume.md', 'cleanup.txt', 'video/run.yaml'])
const media = /^(baseline|treatment|video|logs)\/.+\.(png|webp|jpe?g|gif|mp4|webm|vtt|log|txt|json|jsonl|csv|har|wav|srt)$/i

function root(home) {
  for (const dir of [path.join(home, '.agent-os'), evidenceAt(home)]) {
    const stat = exists(dir)
    if (!stat) return false
    if (!stat.isDirectory()) throw Error('Expected a real directory at ' + dir)
  }
  return true
}

function requireOwned(home) {
  const ignore = path.join(evidenceAt(home), '.gitignore')
  if (!exists(ignore)?.isFile() || fs.readFileSync(ignore, 'utf8').trim() !== '*') throw Error('Missing evidence ignore rule')
  if (exists(path.join(home, '.git')) && git(home, ['ls-files', '--', EVIDENCE]) !== '') {
    throw Error('Cannot rule out tracked evidence files')
  }
}

// Never follow a link, take a path from evidence.json as a deletion target, or recursively remove a directory.
function inventory(folder) {
  const files = []
  const dirs = []
  let unsafe = false
  function visit(dir, prefix) {
    for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, item.name)
      const name = prefix + item.name
      const stat = fs.lstatSync(file)
      if (stat.isDirectory() && !item.name.startsWith('.')) {
        if (!/^(baseline|treatment|video|logs)(\/|$)/.test(name)) unsafe = true
        visit(file, name + '/')
        dirs.push(file)
      } else if (stat.isFile() && stat.nlink === 1) {
        files.push({ file, name, size: stat.size, stat })
      } else unsafe = true
    }
  }
  visit(folder, '')
  return { files, dirs, unsafe }
}

function artifacts(folder) {
  const names = new Set()
  const evidence = readRaw(path.join(folder, 'evidence.json'))
  for (const claim of Array.isArray(evidence?.claims) ? evidence.claims : []) {
    for (const side of [claim?.baseline, claim?.treatment]) {
      for (const ref of [side?.text, side?.image]) {
        for (const value of [ref].flat()) if (typeof value === 'string') names.add(value)
      }
    }
  }
  for (const value of [evidence?.deslop?.text, evidence?.video?.file, evidence?.video?.captions]) {
    if (typeof value === 'string') names.add(value)
  }
  return names
}

// A paused or active run can refer to a baseline captured under an older run.
function protectBaselines(home, entries, held) {
  for (const { name } of entries) {
    const file = runFile(home, name)
    if (!exists(file)?.isFile()) continue
    const run = readRaw(file)
    if (typeof run?.baseline !== 'string' || (run.open === false && !run.paused && !held.has(name))) continue
    const target = real(path.resolve(home, run.baseline))
    const [source] = path.relative(real(evidenceAt(home)), target).split(path.sep)
    if (validName(source)) held.add(source)
  }
}

const bytes = files => files.reduce((total, f) => total + f.size, 0)
function inspect(home, name, settings, now, held) {
  const folder = folderOf(home, name)
  const { files, dirs, unsafe } = inventory(folder)
  const size = {
    total: bytes(files),
    video: bytes(files.filter(f => /\.(mp4|webm|gif)$/i.test(f.name))),
    images: bytes(files.filter(f => /\.(png|webp|jpe?g)$/i.test(f.name))),
  }
  const keep = reason => ({ name, ...size, action: 'keep', reason })
  if (unsafe) return keep('link or unexpected directory')
  const run = readRaw(runFile(home, name))
  if (run?.open === false && readJson(runFile(home, name))?.open !== false) return keep('inconsistent closure')
  if (!run || run.id !== name) return keep('invalid run')
  if (held.has(name)) return keep('session')
  const meta = readRaw(metaFile(home, name))
  const result = decide(run, meta, settings, now)
  if (result.action === 'keep') return keep(result.reason)
  const known = artifacts(folder)
  if (files.some(f => !history.has(f.name) && !receipts.has(f.name) && !media.test(f.name) && !known.has(f.name))) return keep('unknown file')
  const victims = result.action === 'delete' ? files : files.filter(f => !history.has(f.name))
  const archive = {}
  let reclaim = bytes(victims)
  if (result.action === 'compact') {
    const summary = path.join(folder, 'summary.md')
    const body = exists(summary) ? fs.readFileSync(summary, 'utf8') : name + ' · ' + run.outcome
    archive.run = JSON.stringify({ ...run, compactedAt: new Date(now).toISOString() }, null, 1)
    archive.summary = '> Archived result. Original evidence has been removed. Run the checks again to verify.\n\n' +
      body.replace(/<!-- agent-os-evidence: .*? -->/g, '')
    reclaim += bytes(files.filter(f => ['summary.md', 'run.json'].includes(f.name))) -
      Buffer.byteLength(archive.summary) - Buffer.byteLength(archive.run)
  }
  return { name, ...size, ...result, reclaim, victims, dirs, archive, files }
}

function unchanged({ file, stat }) {
  const current = exists(file)
  return current?.isFile() && current.ino === stat.ino && current.dev === stat.dev &&
    current.size === stat.size && current.ctimeMs === stat.ctimeMs && current.mtimeMs === stat.mtimeMs
}

function apply(home, row) {
  const { name, action, archive, victims, dirs } = row
  const folder = folderOf(home, name)
  const file = runFile(home, name)
  if (real(folder) !== path.join(real(home), EVIDENCE, name) || !row.files.every(unchanged)) throw Error('Evidence changed during cleanup')
  if (action === 'compact') {
    replace(file, archive.run)
    replace(path.join(folder, 'summary.md'), archive.summary)
  }
  for (const item of victims) {
    if (item.file === file) continue
    if (real(item.file) !== path.join(real(folder), item.name)) throw Error('Unexpected artifact path')
    fs.unlinkSync(item.file)
  }
  for (const dir of dirs) fs.rmdirSync(dir)
  if (action === 'delete') {
    const copy = decisionPath(stateDir(), file)
    if (exists(copy)?.isFile()) fs.unlinkSync(copy)
    fs.unlinkSync(file)
    fs.rmdirSync(folder)
  }
}

function due(home, settings, now) {
  const last = exists(stamp(home))?.isFile() && readRaw(stamp(home))?.at
  return settings.enabled && (!Number.isFinite(last) || now - last >= settings.cleanupIntervalHours * 3600000)
}

function locked(home, fn) {
  try {
    fs.mkdirSync(lock(home))
  } catch (error) {
    if (error.code === 'EEXIST') throw Error('Cleanup is locked. Retry after the other operation finishes.')
    throw error
  }
  try {
    return fn()
  } finally {
    fs.rmdirSync(lock(home))
  }
}

export function sweep(home, { preview = false, auto = false, now = Date.now() } = {}) {
  const settings = policy()
  if (!root(home)) return { rows: [], expired: 0, enabled: settings.enabled }
  const scan = () => {
    if (auto && !due(home, settings, now)) return
    const { held, expired } = sessions(home, now)
    const rows = []
    const mutate = !preview && settings.enabled
    requireOwned(home)
    const entries = fs.readdirSync(evidenceAt(home), { withFileTypes: true }).filter(e => e.isDirectory() && validName(e.name))
    protectBaselines(home, entries, held)
    for (const { name } of entries) {
      const row = inspect(home, name, settings, now, held)
      if (mutate && row.action !== 'keep') {
        const result = withRunLock(home, name, () => {
          apply(home, row)
          return {}
        })
        if (result.problem) Object.assign(row, { action: 'keep', reason: 'busy', reclaim: 0 })
      }
      const { victims, dirs, archive, files, ...summary } = row
      rows.push(summary)
    }
    const archived = new Set(rows.filter(row => row.action !== 'keep').map(row => row.name))
    const stale = expired.filter(item => item.closed || archived.has(item.name))
    if (mutate) {
      for (const item of stale) if (unchanged(item)) fs.unlinkSync(item.file)
      replace(stamp(home), JSON.stringify({ at: now }))
    }
    return { rows, expired: stale.length, enabled: settings.enabled }
  }
  return preview || !settings.enabled ? scan() : locked(home, scan)
}

export function scheduleCleanup(home) {
  try {
    if (!root(home) || exists(lock(home)) || !due(home, policy(), Date.now())) return
    const worker = spawn(process.execPath, [fileURLToPath(import.meta.url), '--scheduled'], {
      cwd: home, detached: true, stdio: 'ignore', windowsHide: true,
    })
    worker.on('error', () => {})
    worker.unref()
  } catch {
    // Cleanup is optional. The CLI reports invalid settings and permissions.
  }
}

function change(home, name, command, status, number) {
  if (!validName(name) || !root(home)) throw Error('Expected a run name in this project')
  requireOwned(home)
  return locked(home, () => {
    const result = withRunLock(home, name, () => {
      const file = metaFile(home, name)
      if (!exists(folderOf(home, name))?.isDirectory() || !exists(runFile(home, name))?.isFile() || !exists(file)?.isFile()) {
        throw Error('Expected a managed run')
      }
      const run = readRaw(runFile(home, name))
      const meta = readRaw(file)
      if (run?.id !== name || meta?.version !== 1 || meta.startedAt !== run.startedAt) throw Error('Invalid run metadata')
      if (command === 'delivery') {
        if (status === 'local' && !number && meta.delivery === 'pending') {
          meta.delivery = 'local'
        } else if (status === 'pending' && !number && ['local', 'merged', 'closed', 'pending'].includes(meta.delivery)) {
          delete meta.pr
          meta.delivery = 'pending'
        } else if (['open', 'merged', 'closed'].includes(status) && /^[1-9]\d*$/.test(number) && Number.isSafeInteger(+number) &&
                 (!meta.pr || meta.pr === +number) && (status === 'open' || meta.delivery === 'open')) {
          meta.delivery = status
          meta.pr = +number
        } else throw Error('Expected local, pending, open <PR>, merged <PR> or closed <PR> matching this run')
      } else meta.pinned = command === 'pin'
      replace(file, JSON.stringify(meta))
      return { meta }
    })
    if (result.problem) throw Error(result.problem)
    return result.meta
  })
}

export function storageCli(args, cwd = process.cwd(), output = process.stdout) {
  const [command, name, status, number] = args
  const home = mainTop(cwd)
  const log = line => output.write(line + '\n')
  if ((['pin', 'unpin'].includes(command) && args.length === 2) || (command === 'delivery' && [3, 4].includes(args.length))) {
    log(name + ' ' + JSON.stringify(change(home, name, command, status, number)))
    return 0
  }
  const preview = command === 'storage' || name === '--dry-run'
  if (!(command === 'storage' && args.length === 1 || command === 'cleanup' && (args.length === 1 || args.length === 2 && preview))) {
    throw Error('Usage: storage | cleanup [--dry-run] | pin <run> | unpin <run> | delivery <run> <status> [PR]')
  }
  const { rows, expired, enabled } = sweep(home, { preview })
  if (!enabled) log('Cleanup disabled. Showing preview only.')
  const size = n => n >= 1048576 ? (n / 1048576).toFixed(1) + ' MiB' : n >= 1024 ? (n / 1024).toFixed(1) + ' KiB' : n + ' B'
  for (const row of rows) log([row.action, row.name, row.reason, size(row.total)].filter(Boolean).join('  '))
  const total = rows.reduce((n, row) => n + row.total, 0)
  const reclaim = rows.reduce((n, row) => n + (row.reclaim ?? 0), 0)
  const video = rows.reduce((n, row) => n + row.video, 0)
  const images = rows.reduce((n, row) => n + row.images, 0)
  log(rows.length + ' runs, ' + size(total) + ' before cleanup, ' + expired + ' expired sessions')
  log('Videos ' + size(video) + ', images ' + size(images) + ', other ' + size(total - video - images))
  const label = preview || !enabled ? 'Estimated saving' : 'Space saved'
  log(label + ': ' + size(reclaim) + ' (' + reclaim + ' bytes)')
  const last = exists(stamp(home))?.isFile() && readRaw(stamp(home))?.at
  log('Last cleanup: ' + (Number.isFinite(last) ? new Date(last).toISOString() : 'never'))
  return 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.length === 3 && process.argv[2] === '--scheduled') sweep(process.cwd(), { auto: true })
    else storageCli(process.argv.slice(2))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
