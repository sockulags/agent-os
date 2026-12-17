import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { begin, build, check, denied, FEATURE, gate, prompt, repository, script, stop, tool } from './gate-fixture.mjs'
import { evidenceAt, folderOf, readRaw, runFile, stateDir, stateFile, writeJson } from './gate-store.mjs'
import { withRunLock } from './gate-session.mjs'
import { decisionPath } from './user-decisions.mjs'
import { judge } from './gate.mjs'
import { DAY, decide, defaults, metaFile } from './retention.mjs'
import { storageCli, sweep } from './cleanup.mjs'

const user = fs.mkdtempSync(path.join(os.tmpdir(), 'retention-user-'))
process.env.HOME = process.env.USERPROFILE = user
const config = path.join(user, '.agent-os', 'config.json')
const cli = fileURLToPath(new URL('../../../cli/index.mjs', import.meta.url))
const now = Date.now()
const ago = days => new Date(now - days * DAY).toISOString()
const session = name => 'test-' + name
const command = (home, ...args) => storageCli(args, home, { write() {} })
function seed(home, name, days, extra = {}) {
  const owner = session(name)
  prompt(owner, '$work demo', home)
  begin(owner, FEATURE(name), home)
  const dir = folderOf(home, name)
  const file = runFile(home, name)
  const startedAt = ago(days + 1)
  writeJson(file, { ...readRaw(file), startedAt, open: false, outcome: 'VERIFIED', endedAt: ago(days), ...extra })
  writeJson(metaFile(home, name), { ...readRaw(metaFile(home, name)), startedAt })
  fs.unlinkSync(stateFile(owner))
  fs.writeFileSync(path.join(dir, 'summary.md'), 'Observed value 42\n<!-- agent-os-evidence: stamp -->')
  fs.writeFileSync(path.join(dir, 'decisions.tsv'), 'decision')
  fs.mkdirSync(path.join(dir, 'video', 'frames'), { recursive: true })
  fs.writeFileSync(path.join(dir, 'video/run.yaml'), 'test')
  fs.writeFileSync(path.join(dir, 'video/frames/step.png'), Buffer.alloc(4096))
  fs.writeFileSync(path.join(dir, 'test.txt'), 'output')
  writeJson(path.join(dir, 'evidence.json'), { claims: [{ treatment: { text: 'test.txt' } }] })
  return dir
}

test('retention boundaries use the last closure, never a directory timestamp', () => {
  const run = { open: false, paused: false, startedAt: ago(400), stages: ['feature'], hookReceipt: { requestId: 'r', owner: 's' } }
  const meta = { version: 1, startedAt: run.startedAt, pinned: false, delivery: 'local' }
  const action = (outcome, days, extra) => decide({ ...run, outcome, endedAt: ago(days), ...extra }, meta, defaults, now).action
  for (const [outcome, days] of [['VERIFIED', 14], ['NOT VERIFIED', 30], ['INTERRUPTED', 30], ['BLOCKED', 30], ['NO CHANGE', 7]]) {
    assert.equal(action(outcome, days - 0.001), 'keep')
    assert.equal(action(outcome, days), outcome === 'NO CHANGE' ? 'delete' : 'compact')
    assert.equal(action(outcome, 90), 'delete')
    assert.equal(action(outcome, 91, { closedAt: ago(1) }), 'keep')
  }
  for (const value of [{ paused: true }, { open: true }, { open: undefined }, { outcome: 'FAILED?' }, { pullRequest: 123 },
    { endedAt: '2021' }, { endedAt: ago(-1) }, { closedAt: 'bad' }, { hookReceipt: null }]) {
    assert.equal(action('VERIFIED', 100, value), 'keep')
  }
})

test('real gate, CLI preview, linked worktree, compaction, refusal to verify or resume, final expiry', () => {
  const { folder, run } = repository()
  const dir = seed(folder, 'older', 15)
  const linked = folder + '-linked'
  run('worktree', 'add', '-q', '--detach', linked)
  const invoke = (...args) => execFileSync(process.execPath, [cli, ...args], { cwd: linked, encoding: 'utf8' })
  const before = fs.readdirSync(dir)
  for (const args of [['cleanup', '--dry-run'], ['storage']]) {
    assert.match(invoke(...args), /compact +older/)
    assert.deepEqual(fs.readdirSync(dir), before)
    assert.equal(fs.existsSync(path.join(evidenceAt(folder), '.cleanup.json')), false)
  }
  invoke('pin', 'older')
  assert.match(invoke('cleanup'), /pinned/)
  assert.deepEqual(fs.readdirSync(dir), before)
  invoke('unpin', 'older')
  assert.match(invoke('cleanup'), /compact +older/)
  assert.deepEqual(fs.readdirSync(dir).sort(), ['decisions.tsv', 'retention.json', 'run.json', 'summary.md'])
  const summary = fs.readFileSync(path.join(dir, 'summary.md'), 'utf8')
  assert.match(summary, /Archived result.*\n\nObserved value 42/)
  assert.doesNotMatch(summary, /agent-os-evidence/)
  for (const fn of [build, check]) assert.throws(() => fn(dir), /compacted/)
  assert.match(judge({ verb: 'resume', run: 'older' }, folder), /compacted/)
  assert.match(invoke('cleanup'), /compact history/)
  const decision = decisionPath(stateDir(), runFile(folder, 'older'))
  assert.ok(fs.existsSync(decision))
  sweep(folder, { now: now + 76 * DAY })
  assert.ok(!fs.existsSync(dir) && !fs.existsSync(decision))
  assert.equal(sweep(folder).rows.length, 0)
})

test('PR protection starts before push and requires the same PR number to release', () => {
  const { folder } = repository()
  const dir = seed(folder, 'publish', 100)
  command(folder, 'delivery', 'publish', 'pending')
  assert.equal(sweep(folder).rows[0].action, 'keep')
  command(folder, 'delivery', 'publish', 'open', '43')
  assert.throws(() => command(folder, 'delivery', 'publish', 'merged', '44'))
  assert.equal(sweep(folder).rows[0].action, 'keep')
  command(folder, 'delivery', 'publish', 'merged', '43')
  sweep(folder)
  assert.ok(!fs.existsSync(dir))
})

test('links, unknown files, tracked content, broken metadata and legacy runs survive', () => {
  const { folder, run } = repository()
  const outside = path.join(folder, 'private.txt')
  fs.writeFileSync(outside, 'private')
  const dir = seed(folder, 'unsafe', 120)
  const link = path.join(dir, 'video', 'linked')
  fs.symlinkSync(folder, link, 'junction')
  assert.equal(sweep(folder).rows[0].action, 'keep')
  fs.unlinkSync(link)
  const extra = path.join(dir, 'mine.md')
  fs.writeFileSync(extra, 'mine')
  assert.equal(sweep(folder).rows[0].reason, 'unknown file')
  fs.unlinkSync(extra)
  const meta = metaFile(folder, 'unsafe')
  const valid = fs.readFileSync(meta)
  fs.unlinkSync(meta)
  assert.match(sweep(folder).rows[0].reason, /legacy/)
  fs.writeFileSync(meta, '{')
  assert.equal(sweep(folder).rows[0].action, 'keep')
  fs.writeFileSync(meta, valid)
  run('add', '-f', path.join(dir, 'summary.md'))
  assert.throws(() => sweep(folder), /tracked/)
  assert.ok(fs.existsSync(dir))
  assert.equal(fs.readFileSync(outside, 'utf8'), 'private')
  assert.throws(() => command(folder, 'pin', '../unsafe'))
  assert.throws(() => command(folder, 'cleanup', '--typo'))
})

test('project lock, registration, pending resume and a recent owner prevent concurrent deletion', () => {
  const { folder } = repository()
  const dir = seed(folder, 'busy', 100)
  const lock = path.join(evidenceAt(folder), '.cleanup.lock')
  fs.mkdirSync(lock)
  assert.throws(() => sweep(folder), /locked/)
  fs.rmdirSync(lock)
  withRunLock(folder, 'busy', () => assert.equal(sweep(folder).rows[0].reason, 'busy'))
  const pending = path.join(stateDir(), 'requests', 'other.json')
  writeJson(pending, { run: 'busy', verb: 'resume' })
  assert.equal(sweep(folder).rows[0].action, 'keep')
  fs.unlinkSync(pending)
  writeJson(stateFile('other'), { home: folder, run: 'busy', ended: true, closed: false })
  assert.equal(sweep(folder).rows[0].action, 'keep')
  assert.ok(fs.existsSync(dir))
})

test('read-only end cleans a closed session after a day and the evidence after seven', () => {
  const { folder } = repository()
  prompt('reader', '$work inspect', folder)
  begin('reader', FEATURE('reader') + ' --check "read source"', folder)
  assert.ok(denied(tool('reader', 'Write', { file_path: metaFile(folder, 'reader') }, folder)))
  gate('reader', 'end', folder)
  stop('reader', folder)
  assert.equal(readRaw(runFile(folder, 'reader')).outcome, 'NO CHANGE')
  sweep(folder)
  assert.ok(fs.existsSync(stateFile('reader')))
  sweep(folder, { now: Date.now() + DAY * 2 })
  assert.ok(!fs.existsSync(stateFile('reader')))
  assert.ok(fs.existsSync(runFile(folder, 'reader')))
  sweep(folder, { now: Date.now() + DAY * 8 })
  assert.ok(!fs.existsSync(runFile(folder, 'reader')))
})

test('the real prompt hook runs cleanup off the hook path only once per interval', async () => {
  const { folder } = repository()
  const dir = seed(folder, 'auto', 100)
  const submit = prompt => JSON.parse(execFileSync(process.execPath, [script, 'hook'], {
    cwd: folder, input: JSON.stringify({ hook_event_name: 'UserPromptSubmit', prompt, cwd: folder, session_id: 'start' }),
  }))
  submit('ordinary prompt')
  assert.ok(fs.existsSync(dir))
  assert.match(submit('$work test').hookSpecificOutput.additionalContext, /A run is open/)
  const stamp = path.join(evidenceAt(folder), '.cleanup.json')
  for (let i = 0; i < 100 && !fs.existsSync(stamp); i++) await sleep(50)
  assert.ok(fs.existsSync(stamp) && !fs.existsSync(dir))
  const later = seed(folder, 'later', 100)
  const at = readRaw(stamp).at
  assert.equal(sweep(folder, { auto: true, now: at + DAY - 1 }), undefined)
  assert.ok(fs.existsSync(later))
  sweep(folder, { auto: true, now: at + DAY })
  assert.ok(!fs.existsSync(later))
})

test('disabled and malformed settings never authorize a deletion', () => {
  const { folder } = repository()
  const dir = seed(folder, 'configured', 20)
  try {
    writeJson(config, { retention: { enabled: false } })
    assert.equal(sweep(folder).enabled, false)
    for (const retention of [{ fullDays: 0 }, { historyDays: 1 }, { enabled: 'true' }, { wrong: 42 }, null]) {
      writeJson(config, { retention })
      assert.throws(() => sweep(folder))
    }
    writeJson(config, { retention: { fullDays: 21 } })
    assert.equal(sweep(folder).rows[0].action, 'keep')
    assert.ok(fs.existsSync(path.join(dir, 'video')))
  } finally {
    fs.rmSync(config, { force: true })
  }
})

test('a paused run can still use a baseline held in an older evidence folder', () => {
  const { folder } = repository()
  const original = seed(folder, 'source', 150)
  seed(folder, 'consumer', 120, { open: true, paused: true, baseline: path.join(original, 'video/frames/step.png') })
  sweep(folder)
  assert.ok(fs.existsSync(path.join(original, 'video/frames/step.png')))
})

test('an evidence root redirected to a different project cannot be cleaned', () => {
  const { folder } = repository()
  const other = repository().folder
  const dir = seed(other, 'foreign', 200)
  fs.symlinkSync(path.join(other, '.agent-os'), path.join(folder, '.agent-os'), 'junction')
  assert.throws(() => sweep(folder), /real directory/)
  assert.ok(fs.existsSync(dir))
})
