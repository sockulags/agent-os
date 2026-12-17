import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('../skills/work-minimal/scripts/evidence.mjs', import.meta.url))

function repo(t) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'minimal-proof-'))
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }))
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' })
  const file = name => path.join(cwd, name)
  const folder = file('.agent-os/evidence/.work-minimal/filter')
  const record = path.join(folder, 'evidence.json')
  const data = () => JSON.parse(fs.readFileSync(record, 'utf8'))
  git('init', '-q')
  fs.writeFileSync(file('.gitignore'), 'capture.txt\n')
  fs.writeFileSync(file('value'), 'approved')
  git('add', '.')
  git('-c', 'user.name=Fixture', '-c', 'user.email=test@example.com', 'commit', '-qm', 'base')
  function call(args, code = 0) {
    const r = spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' })
    assert.equal(r.status, code, r.stderr + r.stdout)
    return r.stderr + r.stdout
  }
  const run = (label = 'rows', js = 'console.log("five")', extra = [], code = 0) =>
    call(['run', 'filter', label, 'five rows', ...extra, '--', process.execPath, '-e', js], code)
  const review = (id, verdict = 'APPROVED', code = 0) =>
    call(['review', 'filter', id, verdict, 'independent fixture', 'checked ordering'], code)
  const check = (code = 0, reviewed = false) => call(['check', 'filter', ...(reviewed ? ['--reviewed'] : [])], code)
  return { file, git, folder, data, record, call, run, review, check }
}

test('capture real output, check every label and bind an independent decision to the candidate', t => {
  const { git, folder, data, run, review, check } = repo(t)
  run()
  const first = data().candidate
  assert.equal(fs.readFileSync(path.join(folder, 'rows.log'), 'utf8'), 'five\n')
  assert.match(check(), /no review recorded/)
  check(1, true)
  review(first, 'CHANGES_REQUESTED')
  check(1)
  run('ordering')
  assert.equal(data().checks.length, 2)
  review(first, 'APPROVED', 1)
  check(1, true)
  review(data().candidate)
  check(0, true)
  assert.equal(git('status', '--porcelain'), '')
  run('rows')
  assert.equal(data().checks.length, 2)
  check(1, true)
})

test('a replaced or missing log or separate capture invalidates an approval', t => {
  const { folder, file, run, data, review, check } = repo(t)
  run('rows', 'require("fs").writeFileSync("capture.txt","proof")', ['--artifact', 'capture.txt'])
  review(data().candidate)
  check(0, true)
  for (const target of [file('capture.txt'), path.join(folder, 'rows.log')]) {
    const bytes = fs.readFileSync(target)
    fs.writeFileSync(target, 'The moon orbits the Earth. No check was run.')
    check(1, true)
    fs.unlinkSync(target)
    check(1)
    fs.writeFileSync(target, bytes)
    check(0, true)
  }
  assert.match(run('rows', 'console.log(1)', ['--artifact', 'capture.txt'], 1), /did not refresh/)
  check(1)
})

test('detect edits to tracked, untracked and staged files and stale results across corrections', t => {
  const { git, run, review, check, file, data } = repo(t)
  const extra = file('new test')
  fs.writeFileSync(extra, 'before')
  run()
  run('other')
  review(data().candidate)
  fs.writeFileSync(extra, 'after')
  assert.match(check(1), /Stale check/)
  fs.writeFileSync(extra, 'before')
  git('add', 'new test')
  check(1)
  git('reset', '-q', 'HEAD', '--', 'new test')
  check(0, true)
  fs.writeFileSync(file('value'), 'changed')
  run()
  assert.match(check(1), /Stale check: other/)
  run('other')
  check()
  check(1, true)
})

test('failed, missing and source-mutating commands cannot reuse green evidence', t => {
  const { run, check, data, call } = repo(t)
  run()
  run('rows', 'process.exit(7)', [], 7)
  assert.equal(data().checks[0].exit, 7)
  check(1)
  run()
  call(['run', 'filter', 'rows', 'result', '--', 'missing-minimal-fixture-command'], 1)
  check(1)
  run()
  assert.match(run('rows', 'require("fs").writeFileSync("value","wrong")', [], 1), /Source changed/)
  check(1)
})

test('reject edited metadata, unsafe paths and redirected evidence folders', t => {
  const { data, call, run, review, check, file, record } = repo(t)
  call(['run', '../escape', 'test', 'goal', '--', process.execPath, '-v'], 1)
  run()
  review(data().candidate, 'BLOCKED')
  const modified = data()
  modified.review.decision = 'APPROVED'
  fs.writeFileSync(record, JSON.stringify(modified))
  assert.match(check(1), /edited evidence/)
  const outside = file('outside')
  fs.mkdirSync(outside)
  fs.symlinkSync(outside, file('.agent-os/evidence/.work-minimal/trap'), 'junction')
  call(['run', 'trap', 'test', 'goal', '--', process.execPath, '-v'], 1)
  assert.deepEqual(fs.readdirSync(outside), [])
})
