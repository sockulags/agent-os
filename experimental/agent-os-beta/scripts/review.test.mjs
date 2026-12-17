import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { build, check, cleanupReceipt, FEATURE, gate, prompt, repository, runJson, stop, closeRun } from './gate-fixture.mjs'

const cli = (folder, run, ...flags) => execFileSync(process.execPath, [fileURLToPath(new URL('evidence-report.mjs', import.meta.url)), run, ...flags], { cwd: folder, encoding: 'utf8' }).trim()

function setup(run, { units = false, host = 'codex' } = {}) {
  const { folder, run: git } = repository()
  prompt(run, '$work replace one with two', folder, host)
  const opts = units ? '--journey the-work-is-large --stage deliver-units --run ' + run : FEATURE(run)
  assert.deepEqual(gate(run, 'begin ' + opts + ' --check "file contains two"', folder), {})
  const dir = path.join(folder, '.agent-os', 'evidence', run)
  fs.writeFileSync(path.join(folder, 'a.txt'), 'two\n')
  if (units) {
    fs.writeFileSync(path.join(dir, 'run-log.md'), 'Updated text and checked it.')
    assert.deepEqual(gate(run, 'last-unit', folder), {})
  }
  fs.copyFileSync(path.join(folder, 'a.txt'), path.join(dir, 'read.txt'))
  const evidence = {
    title: 'Update', summary: 'Updated file', video: { none: 'Text only' },
    claims: [{ claim: 'file contains two', verdict: 'VERIFIED', check: 'Read a.txt', treatment: { text: 'read.txt' } }],
    deslop: cleanupReceipt(dir),
  }
  const candidate = () => cli(folder, run, '--candidate')
  const review = { mode: 'independent', reviewer: 'reader-1', scope: 'a.txt and its callers', status: 'APPROVED', decision: 'APPROVED', result: 'The caller accepts two.', candidate: candidate() }
  const save = (record = review) => fs.writeFileSync(path.join(dir, 'evidence.json'), JSON.stringify({ ...evidence, review: record }))
  return { folder, dir, git, evidence, candidate, review, save, state: () => runJson(folder, run) }
}

for (const status of ['CHANGES_REQUESTED', 'BLOCKED']) {
  test('green claims cannot close a review with ' + status, () => {
    const run = status.toLowerCase().replace('_', '-')
    const { dir, folder, save, review, state } = setup(run, { units: status === 'CHANGES_REQUESTED' })
    review.status = review.decision = status
    review.result = status === 'BLOCKED' ? 'No answer returned.' : 'The caller requires one.'
    if (status === 'BLOCKED') delete review.reviewer
    save()
    const { summary, report } = build(dir, { html: true })
    for (const file of [summary, report]) {
      const text = fs.readFileSync(file, 'utf8')
      assert.match(text, /VERIFIED/)
      assert.ok(text.includes(status))
      assert.match(text, /Delivery: BLOCKED/)
    }
    assert.match(stop(run, folder).systemMessage, /stays open/)
    assert.equal(state().open, true)
    assert.equal(state().outcome, 'BLOCKED')
    assert.match(closeRun(folder, run, { force: true }), /review/)
    assert.equal(state().open, true)
  })
}

test('the coordinator can dismiss a supported-looking objection only with a reason and a returned review', () => {
  const run = 'override'
  const { dir, folder, save, review, state } = setup(run)
  save({ mode: 'independent', result: 'APPROVED' })
  assert.throws(() => build(dir), /review.status/)
  for (const field of ['status', 'decision', 'candidate', 'scope', 'reviewer']) {
    save({ ...review, [field]: ' ' })
    assert.throws(() => build(dir), new RegExp('review.' + field))
  }
  review.status = 'CHANGES_REQUESTED'
  review.result = 'A caller might require one.'
  save()
  assert.throws(() => build(dir), /reason/)
  review.reason = 'The caller accepts both values in the compatibility test.'
  save({ ...review, status: 'BLOCKED' })
  assert.throws(() => build(dir), /BLOCKED/)
  save()
  const text = fs.readFileSync(build(dir).summary, 'utf8')
  for (const part of [review.status, review.result, review.decision, review.reason, review.reviewer, review.scope, review.candidate]) assert.ok(text.includes(part))
  assert.deepEqual(stop(run, folder), {})
  assert.equal(state().outcome, 'VERIFIED')
})

test('rebuilding cannot move a review to an edited untracked file, a changed binary or a later commit', () => {
  const run = 'changed-after-review'
  const { dir, folder, git, candidate, save, review, state } = setup(run)
  const file = path.join(folder, 'new file.dat')
  fs.writeFileSync(file, Buffer.from([0, 1]))
  review.candidate = candidate()
  save()
  build(dir)
  check(dir)
  fs.writeFileSync(file, Buffer.from([0, 2]))
  assert.throws(() => check(dir), /older than the code/)
  assert.throws(() => build(dir), /review.candidate/)
  assert.equal(stop(run, folder).decision, 'block')
  git('add', 'new file.dat')
  git('commit', '-qm', 'binary')
  assert.throws(() => build(dir), /review.candidate/)
  fs.writeFileSync(file, Buffer.from([0, 3]))
  review.candidate = candidate()
  save()
  build(dir)
  fs.writeFileSync(file, Buffer.from([0, 4]))
  assert.throws(() => build(dir), /review.candidate/)
  save({ ...review, candidate: candidate() })
  build(dir)
  assert.equal(closeRun(folder, run, { force: true }), null)
  assert.equal(state().outcome, 'VERIFIED')
})

test('a reviewer launch with no answer can record the blocker but cannot close the run', () => {
  const run = 'start-only'
  const { dir, folder, save, review, state } = setup(run, { host: 'claude' })
  const reads = ['deslop', 'no-comments'].map((name) => ({ name: 'Read', input: { file_path: 'C:/p/skills/work/tools/' + name + '.md' } }))
  reads.push({ name: 'Agent', input: { prompt: 'Read worker.md and workers/reviewer.md first.', model: 'opus' } })
  const transcript = path.join(dir, 'reads.jsonl')
  fs.writeFileSync(transcript, reads.map((item) => JSON.stringify({ message: { content: [{ type: 'tool_use', ...item }] } })).join('\n'))
  save({ ...review, status: 'BLOCKED', decision: 'BLOCKED', result: 'No answer returned.' })
  build(dir)
  stop(run, folder, { transcript_path: transcript })
  assert.equal(state().outcome, 'BLOCKED')
  assert.equal(state().open, true)
})

test('the same code needs a fresh review when the user changes the check', () => {
  const run = 'updated-check'
  const { dir, folder, candidate, save, review, evidence, state } = setup(run)
  prompt(run, 'New check: the file ends with a newline', folder, 'codex')
  evidence.decisionRevision = state().decisionRevision
  assert.equal(evidence.decisionRevision, 1)
  fs.writeFileSync(path.join(dir, 'read.txt'), 'two\n')
  const captured = new Date(Date.parse(state().decisionHistory[0].at) + 1)
  fs.utimesSync(path.join(dir, 'read.txt'), captured, captured)
  save()
  assert.throws(() => build(dir), /review.candidate/)
  save({ ...review, candidate: candidate() })
  build(dir)
  check(dir)
})

test('a report cannot change a decision in place even when the file time is unchanged', () => {
  const { dir, review, save } = setup('replace-decision')
  save({ ...review, status: 'CHANGES_REQUESTED', decision: 'CHANGES_REQUESTED' })
  build(dir)
  save()
  fs.utimesSync(path.join(dir, 'evidence.json'), 1, 1)
  assert.throws(() => check(dir), /evidence.json changed/)
})

test('a readable Claude transcript can report a missing review and must show a return before approval', () => {
  const run = 'match-review'
  const { dir, folder, review, save, state } = setup(run, { host: 'claude' })
  const file = path.join(dir, 'events.jsonl')
  const event = (part) => fs.appendFileSync(file, JSON.stringify({ message: { content: [part] } }) + '\n')
  const finish = () => stop(run, folder, { transcript_path: file })
  for (const name of ['deslop', 'no-comments']) event({ type: 'tool_use', name: 'Read', input: { file_path: 'C:/p/skills/work/tools/' + name + '.md' } })
  save({ ...review, reviewer: undefined, status: 'BLOCKED', decision: 'BLOCKED', result: 'No reviewer could start.' })
  build(dir)
  assert.match(finish().systemMessage, /stays open/)
  assert.equal(state().outcome, 'BLOCKED')
  save()
  build(dir)
  const launch = (id, candidate) => event({ type: 'tool_use', name: 'Agent', id, input: { prompt: 'Read workers/reviewer.md for ' + candidate } })
  const answer = (id) => event({ type: 'tool_result', tool_use_id: id, content: 'The caller accepts both values.' })
  launch('old', 'a'.repeat(24))
  answer('old')
  launch('new', review.candidate)
  assert.equal(finish().decision, 'block')
  assert.equal(state().open, true)
  answer('new')
  assert.deepEqual(finish(), {})
  assert.equal(state().outcome, 'VERIFIED')
})
