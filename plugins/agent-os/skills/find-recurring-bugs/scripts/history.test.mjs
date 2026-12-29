import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('./history.mjs', import.meta.url))

function repository(t) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'history '))
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }))
  let day = 1
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', env: { ...process.env,
    GIT_AUTHOR_DATE: `2026-01-${String(day).padStart(2, '0')}T12:00:00Z`, GIT_COMMITTER_DATE: `2026-01-${String(day).padStart(2, '0')}T12:00:00Z`,
    GIT_CONFIG_GLOBAL: os.devNull } }).trim()
  git('init', '-q')
  git('config', 'user.name', 'Fixture')
  git('config', 'user.email', 'fixture@example.com')
  const save = (subject, files, on) => {
    day = on
    for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(cwd, name), text)
    git('add', '-A')
    git('commit', '-qm', subject)
    return git('rev-parse', '--short=9', 'HEAD')
  }
  const audit = (...args) => spawnSync(process.execPath, [script, '--since', '2025-01-01', ...args], { cwd, encoding: 'utf8' })
  return { save, audit }
}

test('separates a repeated fix from a bug that came with a feature', t => {
  const { save, audit } = repository(t)
  save('Start', { 'år rapport.js': 'one\ntwo\nthree\n', 'notes.md': 'a\n' }, 1)
  const feature = save('Add totals', { 'år rapport.js': 'one\ntwo\nthree\ntotal\n' }, 2)
  const first = save('Fix totals', { 'år rapport.js': 'one\ntwo\nthree\ntotal + tax\n' }, 5)
  const second = save('Rättar totalen igen', { 'år rapport.js': 'one\ntwo\nthree\ntotal + tax + fee\n' }, 9)
  save('Fix a typo in the notes', { 'notes.md': 'b\n' }, 10)
  const result = audit()
  assert.equal(result.status, 0, result.stderr)
  const [again, other] = result.stdout.split('## A fix that changed other earlier work')
  assert.match(again, new RegExp(`${second} "Rättar totalen igen"\\n.*from ${first} "Fix totals", 4 day`))
  assert.match(other, new RegExp(`${first} "Fix totals"\\n.*from ${feature} "Add totals", 3 day.*år rapport\\.js`))
  assert.doesNotMatch(other, /"Start"/)
  assert.match(result.stdout, /5 commits, 3 look like fixes, 3 read, 1 could not be traced/)
  assert.match(result.stdout, /- 2 fixes: år rapport\.js/)
})

test('a fix that only adds a line points at the line above it', t => {
  const { save, audit } = repository(t)
  save('Start', { 'a.js': 'top\n' }, 1)
  const feature = save('Add export', { 'a.js': 'top\nexport\n' }, 2)
  save('Fix missing guard', { 'a.js': 'top\nexport\nguard\n' }, 3)
  assert.match(audit().stdout, new RegExp(`from ${feature} "Add export"`))
})

test('continues after an earlier audit, accepts other fix wording and rejects bad input', t => {
  const { save, audit } = repository(t)
  save('Start', { 'a.js': '1\n' }, 1)
  const stop = save('Fix one', { 'a.js': '2\n' }, 2)
  save('KORR-7 two', { 'a.js': '3\n' }, 3)
  assert.match(audit('--after', stop).stdout, /1 commits, 0 look like fixes/)
  assert.match(audit('--after', stop, '--fix', '^KORR').stdout, /1 commits, 1 look like fixes/)
  for (const bad of [['--after=--output=x'], ['--after', 'missing'], ['--limit', '0'], ['--fix', '(']]) {
    const result = audit(...bad)
    assert.equal(result.status, 1)
    assert.match(result.stderr, /^history: \S/)
  }
})
