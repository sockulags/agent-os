// Run: node --test experimental/agent-os-beta/scripts/evidence-report.test.mjs
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { EvidenceError, build, check } from './evidence-report.mjs'

// A 1x1 PNG.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')

function repo() {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'evidence-'))
  const git = (...args) => execFileSync('git', args, { cwd: top, stdio: 'ignore' })
  git('init', '-q')
  git('config', 'user.email', 'test@example.invalid')
  git('config', 'user.name', 'test')
  fs.writeFileSync(path.join(top, 'app.js'), 'export const value = 1\n')
  git('add', '.')
  git('commit', '-q', '-m', 'base')
  const folder = path.join(top, '.agent-os', 'evidence', 'case')
  fs.mkdirSync(path.join(folder, 'treatment'), { recursive: true })
  fs.writeFileSync(path.join(folder, 'treatment', 'after.png'), PNG)
  fs.writeFileSync(path.join(folder, 'treatment', 'after.txt'), 'exit 0\n')
  return { top, folder, git }
}

const claim = (extra = {}) => ({
  claim: 'The value is shown',
  verdict: 'VERIFIED',
  check: 'node app.js',
  baseline: { none: 'the behavior is new' },
  treatment: { image: 'treatment/after.png' },
  ...extra,
})

function write(folder, evidence) {
  fs.writeFileSync(path.join(folder, 'evidence.json'), JSON.stringify({ title: 'Case', summary: 'It changed.', ...evidence }))
}

test('builds a report that needs no network and ignores itself in git', () => {
  const { folder } = repo()
  write(folder, { claims: [claim()] })
  const result = build(folder)
  const html = fs.readFileSync(result.report, 'utf8')
  assert.match(html, /data:image\/png;base64,/)
  assert.doesNotMatch(html, /(src|href)="https?:/)
  assert.doesNotMatch(html, /<script/i)
  assert.equal(fs.readFileSync(path.join(folder, '.gitignore'), 'utf8'), '*\n')
  assert.match(fs.readFileSync(result.summary, 'utf8'), /\| The value is shown \| VERIFIED \|/)
})

test('refuses VERIFIED without a treatment artifact', () => {
  const { folder } = repo()
  write(folder, { claims: [claim({ treatment: { note: 'looked fine' } })] })
  assert.throws(() => build(folder), EvidenceError)
})

test('refuses an artifact that is missing, empty, or outside the folder', () => {
  const { folder, top } = repo()
  write(folder, { claims: [claim({ treatment: { image: 'treatment/missing.png' } })] })
  assert.throws(() => build(folder), /does not exist/)
  fs.writeFileSync(path.join(folder, 'treatment', 'empty.txt'), '')
  write(folder, { claims: [claim({ treatment: { text: 'treatment/empty.txt' } })] })
  assert.throws(() => build(folder), /is empty/)
  write(folder, { claims: [claim({ treatment: { text: path.join(top, 'app.js') } })] })
  assert.throws(() => build(folder), /outside the evidence folder/)
})

test('refuses a verdict without a baseline or a reason there is none', () => {
  const { folder } = repo()
  write(folder, { claims: [claim({ baseline: undefined })] })
  assert.throws(() => build(folder), /needs a baseline/)
})

test('refuses INCONCLUSIVE that does not say what is missing', () => {
  const { folder } = repo()
  write(folder, { claims: [{ claim: 'Screen readers announce it', verdict: 'INCONCLUSIVE' }] })
  assert.throws(() => build(folder), /needs "missing"/)
  write(folder, { claims: [{ claim: 'Screen readers announce it', verdict: 'INCONCLUSIVE', missing: 'a screen reader' }] })
  assert.equal(build(folder).claims, 1)
})

test('escapes claims, notes, artifact text, and diffs', () => {
  const { folder, top } = repo()
  fs.writeFileSync(path.join(top, 'app.js'), 'export const value = "<script>alert(1)</script>"\n')
  fs.writeFileSync(path.join(folder, 'treatment', 'after.txt'), '<script>alert(2)</script>\n')
  write(folder, {
    claims: [claim({ claim: '<script>alert(3)</script>', treatment: { text: 'treatment/after.txt', note: '<img src=x onerror=alert(4)>' } })],
    decisions: [{ decision: '<b>bold</b>', reason: '<script>alert(5)</script>' }],
    changes: { core: [{ file: 'app.js', note: '<script>alert(6)</script>' }] },
  })
  const html = fs.readFileSync(build(folder).report, 'utf8')
  assert.doesNotMatch(html, /<script/i)
  assert.doesNotMatch(html, /<img src=x/)
  assert.match(html, /&lt;script&gt;alert\(1\)/)
  assert.match(html, /&lt;script&gt;alert\(2\)/)
})

test('check fails once the code changes after the report was built', () => {
  const { folder, top } = repo()
  write(folder, { claims: [claim()] })
  build(folder)
  assert.match(check(folder), /^[0-9a-f]{40} [0-9a-f]{12}$/)
  fs.writeFileSync(path.join(top, 'app.js'), 'export const value = 2\n')
  assert.throws(() => check(folder), /older than the code/)
})

test('leaves the evidence folder out of the diff section', () => {
  const { folder, top } = repo()
  fs.writeFileSync(path.join(top, 'app.js'), 'export const value = 2\n')
  write(folder, { claims: [claim()] })
  const html = fs.readFileSync(build(folder).report, 'utf8')
  assert.match(html, /<code>app\.js<\/code>/)
  assert.doesNotMatch(html, /evidence\/case\/evidence\.json/)
})
