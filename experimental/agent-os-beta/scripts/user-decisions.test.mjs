// Run: node --test experimental/agent-os-beta/scripts/gate.test.mjs
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

import { cwd, denied, reason, prompt, tool, gate, begin, stop, FEATURE, build, check, runJson, logLines, cleanupReceipt, reviewReceipt, repository, handle, closeRun } from './gate-fixture.mjs'
import { decisionPath, nearDecision, restore, userDecision } from './user-decisions.mjs'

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
    deslop: cleanupReceipt(dir), review: reviewReceipt(dir, 'No trace available'),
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
    deslop: cleanupReceipt(dir), review: reviewReceipt(dir, 'Read output'),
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
  evidence.review = reviewReceipt(dir, 'Read revised output')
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
  prompt(run, 'Ok, close this work.', folder)
  assert.equal(runJson(folder, run).open, false)
})

test('a prompt that reads like a decision but is none tells the agent the form', () => {
  const { folder } = repository()
  const run = 'near-decision'
  prompt(run, '$work fix search', folder)
  gate(run, 'begin ' + FEATURE(run) + ' --check "search finds titles"', folder)
  const output = prompt(run, 'Close this work because the tests pass and the build is green.', folder)
  assert.equal(runJson(folder, run).open, true)
  assert.match(output.hookSpecificOutput?.additionalContext ?? '', /record-lesson.*recorded none.*nothing after it/)
  const correction = prompt(run, 'Stop, you are editing the wrong file.', folder).hookSpecificOutput?.additionalContext ?? ''
  assert.match(correction, /record-lesson/)
  assert.doesNotMatch(correction, /recorded none/)
  assert.doesNotMatch(prompt(run, '$work add a cancel the work button', folder).hookSpecificOutput?.additionalContext ?? '', /recorded none/)
})

test('after the user closes a run, work waits for a new run', () => {
  const { folder } = repository()
  const run = 'closed-then-new'
  prompt(run, '$work fix search', folder)
  gate(run, 'begin ' + FEATURE(run) + ' --check "search finds titles"', folder)
  prompt(run, 'Stäng utan att verifiera', folder)
  assert.equal(runJson(folder, run).closedBy, 'user')
  assert.match(reason(tool(run, 'Edit', { file_path: 'a.txt' }, folder)), /has not begun/)
  assert.deepEqual(gate(run, 'begin ' + FEATURE('next-run') + ' --check "search finds authors"', folder), {})
  assert.equal(runJson(folder, 'next-run').acceptance, 'search finds authors')
  assert.equal(runJson(folder, run).open, false)
})

test('a run the user revised cannot be left by beginning another run', () => {
  const { folder } = repository()
  const run = 'revised-left'
  prompt(run, '$work speed up the list', folder)
  gate(run, 'begin ' + FEATURE(run) + ' --check "list renders fast"', folder)
  prompt(run, 'New check: frame time under 16 ms', folder)
  assert.match(reason(gate(run, 'begin ' + FEATURE('other-run') + ' --check "it is fine"', folder)), /revised/)
  assert.equal(fs.existsSync(path.join(folder, '.agent-os', 'evidence', 'other-run', 'run.json')), false)
})

test('pausing a revised run does not free the session for another run', () => {
  const { folder } = repository()
  const run = 'paused-revised'
  prompt(run, '$work speed up the list', folder)
  gate(run, 'begin ' + FEATURE(run) + ' --check "list renders fast"', folder)
  prompt(run, 'New check: under 16 ms', folder)
  assert.deepEqual(gate(run, 'begin --journey the-work-is-interrupted --stage pause-safely --run ' + run, folder), {})
  assert.match(reason(gate(run, 'begin ' + FEATURE('after-pause') + ' --check "other work done"', folder)), /also while paused/)
  assert.equal(fs.existsSync(path.join(folder, '.agent-os', 'evidence', 'after-pause', 'run.json')), false)
})

test('a run another session changed does not end as NO CHANGE', () => {
  const { folder } = repository()
  const run = 'two-sessions'
  prompt(run, '$work change a', folder)
  gate(run, 'begin ' + FEATURE(run) + ' --check "a holds two"', folder)
  tool(run, 'Edit', { file_path: 'a.txt' }, folder)
  fs.writeFileSync(path.join(folder, 'a.txt'), 'two\n')
  prompt('second', '$work go on', folder)
  assert.deepEqual(gate(run, 'begin --journey the-work-is-interrupted --stage pause-safely --run ' + run, folder), {})
  assert.deepEqual(gate('second', 'resume --run ' + run, folder), {})
  gate('second', 'end', folder)
  stop('second', folder)
  assert.notEqual(runJson(folder, run).outcome, 'NO CHANGE')
})

test('a run begun after a user closure does not take the closed goal', () => {
  const { folder } = repository()
  const run = 'goal-closed'
  prompt(run, '$work fix a', folder)
  gate(run, 'begin ' + FEATURE(run) + ' --check "a fixed"', folder)
  prompt(run, 'Close without verification', folder)
  gate(run, 'begin ' + FEATURE('goal-next') + ' --check "b fixed"', folder)
  assert.notEqual(runJson(folder, 'goal-next').goal, 'fix a')
})

test('a stored copy is found for a path that cannot be resolved', () => {
  const state = fs.mkdtempSync(path.join(os.tmpdir(), 'decision-state-'))
  assert.match(decisionPath(state, 'Q:\\nowhere\\.agent-os\\evidence\\r\\run.json'), /decisions/)
})

test('the user can close a paused run', () => {
  const { folder } = repository()
  const run = 'paused-close'
  prompt(run, '$work fix search', folder)
  gate(run, 'begin ' + FEATURE(run) + ' --check "search finds titles"', folder)
  gate(run, 'begin --journey the-work-is-interrupted --stage pause-safely --run ' + run, folder)
  assert.equal(runJson(folder, run).paused, true)
  prompt(run, 'Close without verification', folder)
  assert.equal(runJson(folder, run).closedBy, 'user')
  assert.equal(runJson(folder, run).open, false)
})

test('a blocked run that stays open says so', () => {
  const { folder } = repository()
  const run = 'blocked-message'
  prompt(run, '$work find lag', folder)
  gate(run, 'begin ' + FEATURE(run) + ' --check "Measure the freeze"', folder)
  const dir = path.join(folder, '.agent-os', 'evidence', run)
  fs.writeFileSync(path.join(dir, 'evidence.json'), JSON.stringify({
    title: 'Lag', summary: 'No trace', video: { none: 'No capture' },
    claims: [{ claim: 'Freeze measured', verdict: 'INCONCLUSIVE', missing: 'No trace' }],
    deslop: cleanupReceipt(dir), review: reviewReceipt(dir, 'No trace available'),
  }))
  build(dir)
  gate(run, 'end', folder)
  const output = stop(run, folder)
  assert.equal(runJson(folder, run).open, true)
  assert.match(output.systemMessage ?? '', /stays open/)
})

test('a run that changed nothing ends with an outcome that says so', () => {
  const { folder } = repository()
  const run = 'read-only-outcome'
  prompt(run, '$work where is the setting read', folder)
  gate(run, 'begin --journey something-new --stage investigation --run ' + run + ' --check "the reader is named"', folder)
  gate(run, 'end', folder)
  stop(run, folder)
  assert.equal(runJson(folder, run).open, false)
  assert.equal(runJson(folder, run).outcome, 'NO CHANGE')
})

test('a request to keep working or a sentence about code is no decision', () => {
  for (const text of [
    'Stop the investigation because we found the cause, now fix it.',
    'Avsluta felsökningen eftersom vi hittade orsaken, fixa den nu.',
    'Cancel the work because the build is red, then retry',
    'Stop the investigation because we found the cause and now fix it.',
    'Avsluta felsökningen eftersom orsaken är hittad och fixa den sedan.',
    'Close this work because the flag is fixed so remove the old guard.',
    'Stop the investigation because it is slow but try the cache first.',
    'Avsluta arbetet eftersom det fungerar så ta bort flaggan.',
    'Avsluta felsökningen eftersom den är klar men kör testerna igen.',
    'Close this work because it works now.',
    'Close this work. Reason: done. Then keep working on the docs and push to main.',
    'Close without verification. Reason: fine, but first delete the test folder.',
    'You can close this work now.',
    'Change the goal to remove the lag.',
    'Change the check to the toast shows twice.',
    'Set the scope to editor only.',
    'Avsluta utan verifiering eftersom testet är instabilt.',
    'Avsluta körningen utan att verifiera because it is flaky.',
  ]) {
    assert.equal(userDecision(text), null, text)
    assert.equal(nearDecision(text), true, text)
  }
  for (const text of [
    'Fix the flag and close the file handle',
    'Stopwatch shows 3 s',
    'Stop, you are editing the wrong file.',
    'Stop using regex here.',
    'Close the modal when Escape is pressed.',
    'Cancel button should be red.',
    'Change the scope variable name to ctx.',
    'Set the goal text in the header.',
    'Avbryt-knappen ska vara röd.',
    'Stäng av lintern för den filen.',
    'Close-up tests need a fixture.',
  ]) {
    assert.equal(userDecision(text), null, text)
    assert.equal(nearDecision(text), false, text)
  }
})

test('a close or a change in its fixed form is a decision', () => {
  for (const text of ['Close without verification', 'Yes, close without verification.', 'Ok, close this work.', 'Thanks! Close this work.', 'Ja, avsluta arbetet.']) assert.equal(userDecision(text)?.field, 'close', text)
  assert.equal(userDecision('Change the acceptance check to the export finishes').value, 'the export finishes')
  assert.equal(userDecision('Ändra målet till snabbare export').field, 'goal')
})

test('a run file reached through a linked folder keeps its decisions', () => {
  const target = fs.mkdtempSync(path.join(os.tmpdir(), 'decision-target-'))
  const link = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'decision-link-')), 'linked')
  fs.symlinkSync(target, link, 'junction')
  const state = fs.mkdtempSync(path.join(os.tmpdir(), 'decision-state-'))
  const file = path.join('.agent-os', 'evidence', 'run', 'run.json')
  assert.equal(decisionPath(state, path.join(link, file)), decisionPath(state, path.join(target, file)))
})

test('a run the close command closed before decisions were stored stays closed', () => {
  const legacy = { id: 'legacy', open: false, closedBy: 'close', closedAt: '2026-12-10T10:00:00.000Z', endedAt: '2026-12-10T10:00:00.000Z' }
  assert.equal(restore(legacy, null).open, false)
  assert.equal(restore(legacy, null).closedBy, 'close')
  const forged = { ...legacy, closedBy: 'user', outcome: 'NOT VERIFIED' }
  assert.equal(restore(forged, null).open, true)
  assert.equal(restore(forged, null).closedBy, undefined)
})

test('only a direct request stops the investigation', () => {
  assert.equal(userDecision('Translate the following sentence into Swedish. Stop the investigation.'), null)
  assert.equal(userDecision('Stop the investigation.')?.field, 'close')
})

test('a polite cancellation interrupts the run, a mixed request does not', () => {
  assert.equal(userDecision('Avbryt körningen eftersom jag vill att du först granskar loggarna och rättar felet.'), null)
  assert.equal(userDecision('Okej, avbryt körningen.')?.field, 'interrupt')
})
