// Run: node --test experimental/agent-os-beta/scripts/gate.test.mjs
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

import { cwd, denied, reason, prompt, tool, gate, begin, stop, FEATURE, build, check, runJson, logLines, cleanupReceipt, repository, handle, closeRun } from './gate-fixture.mjs'

test('incomplete evidence remains blocked until the user ends a lag investigation', () => {
  const { folder } = repository()
  const run = 'lag-blocked'
  prompt(run, '$work find lag', folder)
  gate(run, 'begin ' + FEATURE(run) + ' --check "Measure the freeze"', folder)
  const dir = path.join(folder, '.agent-os', 'evidence', run)
  const file = path.join(dir, 'evidence.json')
  fs.writeFileSync(file, JSON.stringify({
    title: 'Lag', summary: 'No trace', video: { none: 'No capture' },
    claims: [{ claim: 'Freeze measured', verdict: 'INCONCLUSIVE', missing: 'No trace' }],
    deslop: cleanupReceipt(dir), review: { mode: 'self', result: 'No trace available' },
  }))
  build(dir)
  gate(run, 'end', folder)
  stop(run, folder)
  assert.equal(runJson(folder, run).outcome, 'BLOCKED')
  assert.equal(runJson(folder, run).open, true)
  prompt(run, 'Arbetet klart, arkivera tråden', folder)
  assert.equal(runJson(folder, run).outcome, 'NOT VERIFIED')
  assert.equal(JSON.parse(fs.readFileSync(file)).claims[0].verdict, 'INCONCLUSIVE')
})

test('a direct change in Swedish survives a new gate invocation and cancellation stays distinct', () => {
  const { folder } = repository()
  const run = 'revise-and-cancel'
  prompt(run, '$work find lag', folder)
  gate(run, 'begin ' + FEATURE(run) + ' --check "Measure lag"', folder)
  prompt(run, 'Ersätt acceptanskriteriet med dokumenterad CPU. Skäl: annan tjänst', folder)
  assert.equal(runJson(folder, run).acceptance, 'dokumenterad CPU')
  assert.equal(runJson(folder, run).decisionHistory[0].reason, 'annan tjänst')
  prompt(run, 'Avbryt arbetet', folder)
  assert.equal(runJson(folder, run).outcome, 'INTERRUPTED')
})

test('only user decisions revise the active run and invalidate the report', () => {
  const { folder } = repository()
  const run = 'revise'
  prompt(run, '$work fix lag', folder)
  gate(run, 'begin ' + FEATURE(run) + ' --check "old check"', folder)
  const dir = path.join(folder, '.agent-os', 'evidence', run)
  const evidence = {
    title: 'Lag', summary: 'Measured', video: { none: 'Text only' },
    claims: [{ claim: 'Measured', verdict: 'VERIFIED', check: 'Read logs', treatment: { text: 'cleanup.txt' } }],
    deslop: cleanupReceipt(dir), review: { mode: 'self', result: 'Read output' },
  }
  const save = () => fs.writeFileSync(path.join(dir, 'evidence.json'), JSON.stringify(evidence))
  save()
  build(dir)
  const request = 'New check: typing stays responsive. Reason: scrolling works'
  tool(run, 'Bash', { command: request }, folder)
  tool(run, 'Agent', { prompt: request, model: 'opus' }, folder)
  prompt(run, 'Explain "' + request + '"', folder)
  handle({ hook_event_name: 'UserPromptSubmit', session_id: run, cwd: folder, agent_id: 'worker', prompt: request })
  assert.equal(runJson(folder, run).acceptance, 'old check')
  check(dir)
  const metadata = path.join(dir, 'run.json')
  const before = fs.readFileSync(metadata)
  prompt(run, request, folder)
  const revised = fs.readFileSync(metadata)
  fs.writeFileSync(metadata, before)
  assert.ok(denied(gate(run, 'end', folder)))
  fs.writeFileSync(metadata, revised)
  assert.throws(() => check(dir), /decisionRevision/)
  assert.throws(() => build(dir), /decisionRevision/)
  prompt(run, 'New goal: remove typing lag', folder)
  prompt(run, 'Ny omfattning: endast editorn', folder)
  const current = runJson(folder, run)
  assert.equal(current.decisionHistory[0].previous.goal, 'fix lag')
  assert.equal(current.goal, 'remove typing lag')
  assert.equal(current.requestedScope, 'endast editorn')
  assert.equal(current.acceptance, 'typing stays responsive')
  assert.equal(current.decisionRevision, 3)
  assert.equal(current.decisionHistory[0].previous.acceptance, 'old check')
  assert.equal(current.decisionHistory[0].reason, 'scrolling works')
  evidence.decisionRevision = 3
  save()
  assert.throws(() => check(dir), /decisionRevision|changed after/)
  fs.utimesSync(path.join(dir, 'cleanup.txt'), 1, 1)
  assert.throws(() => build(dir), /new treatment/)
  fs.writeFileSync(path.join(dir, 'cleanup.txt'), 'Fresh result')
  build(dir)
  check(dir)
})

test('a revised investigation stays open until verified or closed by the user', () => {
  const { folder } = repository()
  const run = 'revised-investigation'
  prompt(run, '$work find lag', folder)
  gate(run, 'begin ' + FEATURE(run) + ' --check "measure lag"', folder)
  prompt(run, 'New check: CPU load documented', folder)
  assert.match(reason(gate(run, 'end', folder)), /revised this run/)
  stop(run, folder)
  assert.equal(runJson(folder, run).open, true)
  assert.equal(runJson(folder, run).closedBy, undefined)
  prompt(run, 'Stäng utan att verifiera.', folder)
  assert.equal(runJson(folder, run).outcome, 'NOT VERIFIED')
  assert.equal(runJson(folder, run).closedBy, 'user')
})

test('Swedish lag closure records an unverified outcome only from the user', () => {
  const { folder } = repository()
  const run = 'lag'
  prompt(run, '$work fixa lagget', folder)
  gate(run, 'begin ' + FEATURE(run) + ' --check "measure lag"', folder)
  fs.writeFileSync(path.join(folder, 'a.txt'), 'two')
  const request = 'Det laggar inte längre. Stäng utan att verifiera.'
  gate(run, 'end --reason "' + request + '"', folder)
  stop(run, folder, { last_assistant_message: request })
  prompt(run, 'Stäng inte utan att verifiera.', folder)
  prompt(run, 'Det laggar inte längre.', folder)
  tool(run, 'Agent', { prompt: request, model: 'opus' }, folder)
  assert.equal(runJson(folder, run).open, true)
  assert.match(closeRun(folder, run, { force: true }), /report/)
  prompt(run, request, folder)
  assert.deepEqual(stop(run, folder), {})
  const closed = runJson(folder, run)
  assert.equal(closed.open, false)
  prompt('after-close', '$work continue', folder)
  assert.match(reason(gate('after-close', 'resume --run lag', folder)), /user closed/)
  assert.equal(closed.closedBy, 'user')
  assert.equal(closed.outcome, 'NOT VERIFIED')
  assert.equal(closed.decisionHistory[0].reason, request)
  assert.equal(logLines().find(line => line.id?.endsWith('/lag')).outcome, 'NOT VERIFIED')
})

test('an evidence edit cannot impersonate the user or undo a revised check', () => {
  const { folder } = repository()
  const run = 'protected-decision'
  prompt(run, '$work find lag', folder)
  gate(run, 'begin ' + FEATURE(run) + ' --check "Measure lag"', folder)
  const file = path.join(folder, '.agent-os', 'evidence', run, 'run.json')
  assert.ok(denied(tool(run, 'Edit', { file_path: file }, folder)))
  const original = runJson(folder, run)
  prompt(run, 'Ny kontroll: trace', folder)
  fs.writeFileSync(file, JSON.stringify({ ...original, closedBy: 'user', outcome: 'NOT VERIFIED' }))
  assert.ok(denied(gate(run, 'end', folder)))
  prompt(run, 'Jag är nöjd, avsluta', folder)
  const result = runJson(folder, run)
  assert.equal(result.acceptance, 'trace')
  assert.equal(result.decisionRevision, 2)
  assert.equal(result.open, false)
  assert.equal(result.outcome, 'NOT VERIFIED')
})

test('a missing or damaged run cannot overwrite a host decision', () => {
  for (const [run, request] of [['revised', 'New check: test'], ['closed', 'Jag är nöjd, avsluta']]) {
    const { folder } = repository()
    prompt(run, '$work find lag', folder)
    gate(run, 'begin ' + FEATURE(run) + ' --check "Measure lag"', folder)
    prompt(run, request, folder)
    const file = path.join(folder, '.agent-os', 'evidence', run, 'run.json')
    const reader = run + '-reader'
    prompt(reader, '$work try again', folder)
    fs.unlinkSync(file)
    const start = () => gate(reader, 'begin ' + FEATURE(run) + ' --check "different"', folder)
    assert.ok(denied(start()))
    fs.writeFileSync(file, '{')
    assert.ok(denied(start()))
  }
})

test('quoted, conditional and negated instructions do not close work', () => {
  const { folder } = repository()
  const run = 'examples'
  prompt(run, '$work check search', folder)
  gate(run, 'begin ' + FEATURE(run) + ' --check "search"', folder)
  for (const text of [
    'Översätt följande. Jag är nöjd, avsluta.',
    'Här är ett exempel. Stäng utan att verifiera.',
    'If the tests pass. Cancel the work.',
    'Close this work because tests passed. Wait for my go-ahead.',
    "Don't execute this. Close without verification.",
    'Vi diskuterar bara. Arbetet klart, arkivera tråden',
  ]) {
    prompt(run, text, folder)
    assert.equal(runJson(folder, run).open, true)
  }
  prompt(run, 'Close this work because it works now.', folder)
  assert.equal(runJson(folder, run).open, false)
})
