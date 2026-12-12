// Run: node --test experimental/agent-os-beta/scripts/gate.test.mjs
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

process.env.AGENT_OS_BETA_STATE = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-state-'))
process.env.AGENT_OS_BETA_LOG = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gate-log-')), 'runs.jsonl')
const { handle, parseCommand, editedPaths, scanTranscript, runsSinceReview, unreviewed, untidied, closeRun } = await import('./gate.mjs')

const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-cwd-'))
const script = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'gate.mjs')
const denied = (output) => output.hookSpecificOutput?.permissionDecision === 'deny'
const reason = (output) => output.hookSpecificOutput?.permissionDecisionReason ?? ''
const prompt = (session, text, at = cwd) => handle({ hook_event_name: 'UserPromptSubmit', session_id: session, prompt: text, cwd: at })
const tool = (session, name, input, at = cwd) => handle({ hook_event_name: 'PreToolUse', session_id: session, tool_name: name, tool_input: input, cwd: at })
const tasks = (session, name = 'TaskCreate') => tool(session, name, { subject: 'playbooks/feature.md' })
const gate = (session, rest, at = cwd) => tool(session, 'Bash', { command: `node "C:/x/scripts/gate.mjs" ${rest}` }, at)
const begin = (session, rest, at = cwd) => (tasks(session), gate(session, `begin ${rest}`, at))
const stop = (session, at = cwd, more = {}) => handle({ hook_event_name: 'Stop', session_id: session, cwd: at, ...more })
const FEATURE = (run) => `--journey something-new --stage feature --run ${run}`
const { build, check } = await import('./evidence-report.mjs')
const runJson = (at, run) => JSON.parse(fs.readFileSync(path.join(at, '.agent-os', 'evidence', run, 'run.json'), 'utf8'))
const logLines = () => (fs.existsSync(process.env.AGENT_OS_BETA_LOG) ? fs.readFileSync(process.env.AGENT_OS_BETA_LOG, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)) : [])

function cleanupReceipt(folder) {
  fs.writeFileSync(path.join(folder, 'cleanup.txt'), 'checks passed\n')
  return { none: 'No duplicated code', check: 'node --test', result: 'exit 0', text: 'cleanup.txt' }
}

function repository() {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-repo-'))
  const run = (...args) => execFileSync('git', ['-C', folder, '-c', 'user.name=t', '-c', 'user.email=t@example.test', ...args], { stdio: 'ignore' })
  fs.writeFileSync(path.join(folder, 'a.txt'), 'one\n')
  run('init', '-q')
  run('add', '-A')
  run('commit', '-q', '-m', 'first')
  return { folder, run }
}

test('a session that never used the command is never touched', () => {
  prompt('plain', 'fix the typo in the readme')
  assert.deepEqual(tool('plain', 'Edit', { file_path: 'src/a.ts' }), {})
})

test('an open run refuses edits and says how to begin', () => {
  const opened = prompt('s1', '/agent-os-beta:work add a flag')
  assert.match(opened.hookSpecificOutput.additionalContext, /begin --journey/)
  const output = tool('s1', 'Edit', { file_path: 'src/a.ts' })
  assert.ok(denied(output))
  assert.match(reason(output), /has not begun/)
})

test('a subagent in a run is refused without a model and told the role model', () => {
  prompt('sm', '/agent-os-beta:work add a flag')
  const brief = 'Read C:/x/skills/work/worker.md and C:/x/skills/work/workers/reviewer.md before anything else.'
  const output = tool('sm', 'Agent', { prompt: brief, subagent_type: 'general-purpose' })
  assert.ok(denied(output))
  assert.match(reason(output), /role reviewer the model `opus`/)
  assert.deepEqual(tool('sm', 'Agent', { prompt: brief, model: 'opus' }), {})
  assert.deepEqual(tool('sm', 'Agent', { prompt: 'go on', subagent_type: 'fork' }), {})
  assert.deepEqual(tool('no-run', 'Agent', { prompt: brief }), {})
})

test('an open run still lets the agent save evidence', () => {
  prompt('s2', '/agent-os-beta:work add a flag')
  assert.deepEqual(tool('s2', 'Write', { file_path: '.agent-os/evidence/flag/baseline/help.txt' }), {})
  assert.ok(denied(tool('s2', 'Write', { file_path: '.agent-os/evidence-not/x.txt' })))
})

test('begin needs a journey, a stage that fits it, and a run name', () => {
  prompt('s3', '/agent-os-beta:work add a flag')
  assert.match(reason(begin('s3', '--stage feature --run flag')), /needs --journey/)
  assert.match(reason(begin('s3', '--journey no-such --stage feature --run flag')), /does not exist/)
  assert.match(reason(begin('s3', '--journey something-new --stage no-such --run flag')), /no playbook file/)
  assert.match(reason(begin('s3', '--journey something-new --stage bug-fix --run flag')), /not part of the journey/)
  assert.match(reason(begin('s3', '--journey something-new --stage feature')), /needs --run/)
  assert.ok(denied(tool('s3', 'Edit', { file_path: 'src/a.ts' })))
})

test('begin opens edits and writes the run file', () => {
  prompt('s4', '/work add a flag')
  assert.deepEqual(begin('s4', FEATURE('flag')), {})
  assert.deepEqual(tool('s4', 'Edit', { file_path: 'src/a.ts' }), {})
  const run = runJson(cwd, 'flag')
  assert.equal(run.journey, 'something-new')
  assert.deepEqual(run.stages, ['feature'])
  assert.equal(run.open, true)
})

test('a stage where the state before is the proof needs a baseline, and feature needs none', () => {
  prompt('s5', '/agent-os-beta:work fix the crash')
  assert.match(reason(begin('s5', '--journey it-is-broken --stage bug-fix --run crash')), /needs --baseline/)
  assert.match(reason(begin('s5', '--journey it-is-broken --stage bug-fix --run crash --baseline .agent-os/evidence/crash/baseline')), /does not exist/)
  const folder = path.join(cwd, '.agent-os', 'evidence', 'crash', 'baseline')
  fs.mkdirSync(folder, { recursive: true })
  fs.writeFileSync(path.join(folder, 'repro.txt'), 'fails\n')
  assert.deepEqual(begin('s5', '--journey it-is-broken --stage bug-fix --run crash --baseline .agent-os/evidence/crash/baseline'), {})
  assert.equal(runJson(cwd, 'crash').baseline, '.agent-os/evidence/crash/baseline')
})

test('begin is refused every time until a task list call is seen', () => {
  prompt('t1', '/agent-os-beta:work add a flag')
  for (const attempt of [1, 2, 3]) {
    const output = gate('t1', `begin ${FEATURE('tasks')}`)
    assert.ok(denied(output), `attempt ${attempt}`)
    assert.match(reason(output), /task list/)
  }
  tasks('t1', 'mcp__ccd_turn__update_plan')
  assert.deepEqual(gate('t1', `begin ${FEATURE('tasks')}`), {})
})

test('a host with no task list tool says so in the command', () => {
  prompt('t2', '/agent-os-beta:work add a flag')
  assert.deepEqual(gate('t2', `begin ${FEATURE('no-tasks')} --no-task-list "the host has none"`), {})
})

test('a run that delivered units cannot leave that stage with no run log', () => {
  prompt('q1', '/agent-os-beta:work deliver the plan')
  begin('q1', '--journey the-work-is-large --stage deliver-units --run log-first')
  assert.match(reason(gate('q1', 'begin --journey the-work-is-large --stage evidence-and-pr')), /no run log/)
  fs.writeFileSync(path.join(cwd, '.agent-os', 'evidence', 'log-first', 'run-log.md'), '| U1 | done |\n')
  assert.deepEqual(gate('q1', 'begin --journey the-work-is-large --stage evidence-and-pr'), {})
})

test('a run name ends at the shell mark that follows it', () => {
  assert.equal(parseCommand('node gate.mjs begin --journey something-new --stage feature --run greet-flags; git status').run, 'greet-flags')
  assert.equal(parseCommand('node gate.mjs begin --journey something-new --stage feature --run a-b && ls').run, 'a-b')
})

test('the shared exit fits any journey', () => {
  prompt('x1', '/agent-os-beta:work add a filter')
  begin('x1', FEATURE('exit'))
  assert.deepEqual(gate('x1', 'begin --journey something-new --stage evidence-and-pr'), {})
  assert.deepEqual(runJson(cwd, 'exit').stages, ['feature', 'evidence-and-pr'])
})

test('the next stage opens with the same command and keeps the run', () => {
  prompt('n1', '/agent-os-beta:work how does the list work, then add a filter')
  begin('n1', '--journey something-new --stage investigation --run filter')
  assert.deepEqual(gate('n1', 'begin --journey something-new --stage feature'), {})
  const run = runJson(cwd, 'filter')
  assert.deepEqual(run.stages, ['investigation', 'feature'])
  assert.equal(run.stage, 'feature')
})

test('a run that changed files cannot stop without a report, and is released after two refusals', () => {
  prompt('s7', '/agent-os-beta:work add a flag')
  assert.deepEqual(stop('s7'), {})
  begin('s7', FEATURE('stop'))
  assert.deepEqual(stop('s7'), {})
  tool('s7', 'Edit', { file_path: 'src/a.ts' })
  assert.equal(stop('s7').decision, 'block')
  assert.equal(stop('s7').decision, 'block')
  const released = stop('s7')
  assert.equal(released.decision, undefined)
  assert.match(released.systemMessage, /ended without/)
  assert.equal(runJson(cwd, 'stop').stopRefusals, 3)
  assert.deepEqual(runJson(cwd, 'stop').stopRefusalCodes, { 'no-report': 3 })
  // The release holds for that turn only. The next turn is refused again.
  assert.equal(stop('s7').decision, 'block')
  assert.equal(stop('s7').decision, 'block')
  assert.equal(stop('s7').decision, undefined)
  assert.equal(stop('s7').decision, 'block')
})

test('an edit inside the evidence folder does not count as a change', () => {
  prompt('s8', '/agent-os-beta:work add a flag')
  begin('s8', FEATURE('evidence-only'))
  tool('s8', 'Write', { file_path: '.agent-os/evidence/evidence-only/evidence.json' })
  assert.deepEqual(stop('s8'), {})
})

test('plans, policy files and files outside the repository need a begun run and no report', () => {
  prompt('s9', '/agent-os-beta:work plan the initiative')
  assert.ok(denied(tool('s9', 'Write', { file_path: 'intents/2026-11-x/intent.md' })))
  begin('s9', '--journey the-work-is-large --stage initiative --run plan')
  assert.deepEqual(tool('s9', 'Write', { file_path: 'intents/2026-11-x/intent.md' }), {})
  assert.deepEqual(tool('s9', 'Edit', { file_path: 'AGENTS.md' }), {})
  assert.deepEqual(tool('s9', 'Write', { file_path: path.join(os.tmpdir(), 'elsewhere', 'personal-mode.md') }), {})
  assert.deepEqual(stop('s9'), {})
})

test('a file changed by a shell command counts as a change at the stop', () => {
  const { folder } = repository()
  prompt('g1', '/agent-os-beta:work change a', folder)
  begin('g1', FEATURE('shell'), folder)
  assert.deepEqual(stop('g1', folder), {})
  fs.writeFileSync(path.join(folder, 'a.txt'), 'two\n')
  assert.equal(stop('g1', folder).decision, 'block')
})

test('files under the evidence folder and intents do not count as a change in the tree', () => {
  const { folder } = repository()
  prompt('g2', '/agent-os-beta:work plan', folder)
  begin('g2', FEATURE('plans'), folder)
  fs.mkdirSync(path.join(folder, '.agent-os', 'evidence', 'x'), { recursive: true })
  fs.writeFileSync(path.join(folder, '.agent-os', 'evidence', 'x', 'out.txt'), 'out\n')
  fs.mkdirSync(path.join(folder, 'intents', 'y'), { recursive: true })
  fs.writeFileSync(path.join(folder, 'intents', 'y', 'intent.md'), '# y\n')
  assert.deepEqual(stop('g2', folder), {})
})

test('a file changed by a shell command before begin is refused once at the next shell call', () => {
  const { folder } = repository()
  prompt('g3', '/agent-os-beta:work change a', folder)
  assert.deepEqual(tool('g3', 'Bash', { command: 'git status' }, folder), {})
  fs.writeFileSync(path.join(folder, 'new.txt'), 'new\n')
  const next = tool('g3', 'Bash', { command: 'git status' }, folder)
  assert.ok(denied(next))
  assert.match(reason(next), /before this run began/)
  assert.deepEqual(tool('g3', 'Bash', { command: 'git status' }, folder), {})
  assert.equal(stop('g3', folder).decision, 'block')
})

test('begin makes the evidence folder ignore itself in git', () => {
  const { folder } = repository()
  prompt('g4', '/agent-os-beta:work change a', folder)
  assert.deepEqual(begin('g4', FEATURE('ignored'), folder), {})
  fs.writeFileSync(path.join(folder, '.agent-os', 'evidence', 'ignored', 'shot.png'), 'x')
  assert.equal(execFileSync('git', ['-C', folder, 'status', '--porcelain'], { encoding: 'utf8' }), '')
})

test('a run that delivers units needs a current run log, and the report only after the last unit', () => {
  const { folder } = repository()
  prompt('u1', '/agent-os-beta:work deliver the plan', folder)
  begin('u1', '--journey the-work-is-large --stage deliver-units --run units', folder)
  tool('u1', 'Edit', { file_path: 'a.txt' }, folder)
  fs.writeFileSync(path.join(folder, 'a.txt'), 'two\n')
  const first = stop('u1', folder)
  assert.equal(first.decision, 'block')
  assert.match(first.reason, /run log/)
  fs.writeFileSync(path.join(folder, '.agent-os', 'evidence', 'units', 'run-log.md'), '| U1 | done |\n')
  fs.utimesSync(path.join(folder, '.agent-os', 'evidence', 'units', 'run-log.md'), new Date(Date.now() + 5000), new Date(Date.now() + 5000))
  assert.deepEqual(stop('u1', folder), {})
  assert.equal(logLines().some((line) => line.id?.endsWith('/units')), false)
  assert.deepEqual(gate('u1', 'last-unit', folder), {})
  const last = stop('u1', folder)
  assert.equal(last.decision, 'block')
  assert.match(last.reason, /evidence report/)
  assert.deepEqual(runJson(folder, 'units').stopRefusalCodes, { 'run-log-stale': 1, 'no-report': 1 })
})

test('a new session sees the open run and resumes it', () => {
  const { folder } = repository()
  prompt('r1', '/agent-os-beta:work add a filter', folder)
  begin('r1', FEATURE('resume-me'), folder)
  const opened = prompt('r2', '/agent-os-beta:work', folder)
  assert.match(opened.hookSpecificOutput.additionalContext, /resume-me \(something-new, stage feature\)/)
  assert.ok(denied(tool('r2', 'Edit', { file_path: 'a.txt' }, folder)))
  assert.match(reason(gate('r2', 'resume --run no-such', folder)), /does not exist/)
  tasks('r2')
  assert.deepEqual(gate('r2', 'resume --run resume-me', folder), {})
  assert.deepEqual(tool('r2', 'Edit', { file_path: 'a.txt' }, folder), {})
})

test('a pause keeps the journey and the stage, keeps the run open, and lets a turn end with a change and no report', () => {
  const { folder } = repository()
  prompt('z1', '/agent-os-beta:work add a filter', folder)
  begin('z1', FEATURE('paused'), folder)
  tool('z1', 'Edit', { file_path: 'a.txt' }, folder)
  fs.writeFileSync(path.join(folder, 'a.txt'), 'half done\n')
  assert.deepEqual(gate('z1', 'begin --journey the-work-is-interrupted --stage pause-safely', folder), {})
  const run = runJson(folder, 'paused')
  assert.equal(run.journey, 'something-new')
  assert.equal(run.stage, 'feature')
  assert.equal(run.paused, true)
  assert.deepEqual(run.stages, ['feature', 'pause-safely'])
  assert.match(reason(gate('z1', 'end', folder)), /paused run stays open/)
  assert.deepEqual(stop('z1', folder), {})
  assert.equal(runJson(folder, 'paused').open, true)
  assert.equal(logLines().some((line) => line.id?.endsWith('/paused')), false)
  const next = prompt('z2', '/agent-os-beta:work', folder)
  assert.match(next.hookSpecificOutput.additionalContext, /paused \(something-new, stage feature\)/)
  tasks('z2')
  assert.deepEqual(gate('z2', 'resume --run paused', folder), {})
  assert.equal(runJson(folder, 'paused').paused, false)
})

test('a run with no change ends with the end command and leaves exactly one line in the log', () => {
  const { folder } = repository()
  const transcript = path.join(folder, '..', `${path.basename(folder)}.jsonl`)
  const use = (name, input) => JSON.stringify({ timestamp: new Date(Date.now() + 1000).toISOString(), message: { content: [{ type: 'tool_use', name, input }] } })
  fs.writeFileSync(transcript, [use('Read', { file_path: 'C:\\p\\skills\\work\\tools\\how.md' }), use('Bash', { command: 'cat /p/skills/work/playbooks/investigation.md' }), use('Agent', { subagent_type: 'reader', model: 'haiku' }), use('Read', { file_path: 'C:\\p\\src\\a.ts' })].join('\n'))
  prompt('e1', '/agent-os-beta:work how does a work', folder)
  begin('e1', '--journey something-new --stage investigation --run answer', folder)
  assert.deepEqual(stop('e1', folder, { transcript_path: transcript }), {})
  assert.equal(logLines().filter((line) => line.id?.endsWith('/answer')).length, 0)
  assert.deepEqual(gate('e1', 'end', folder), {})
  stop('e1', folder, { transcript_path: transcript })
  stop('e1', folder, { transcript_path: transcript })
  assert.deepEqual(tool('e1', 'Agent', { prompt: 'read workers/reader.md' }, folder), {})
  const lines = logLines().filter((line) => line.id?.endsWith('/answer'))
  assert.equal(lines.length, 1)
  assert.deepEqual(lines[0].opened, ['playbooks/investigation.md', 'tools/how.md'])
  assert.deepEqual(lines[0].subagents, [{ role: 'reader', model: 'haiku', named: true }])
  assert.equal(lines[0].journey, 'something-new')
  assert.equal(runJson(folder, 'answer').open, false)
})

test('close ends a run from outside and keeps what run.json and its earlier line hold', () => {
  const { folder } = repository()
  const put = (name, run) => {
    fs.mkdirSync(path.join(folder, '.agent-os', 'evidence', name), { recursive: true })
    fs.writeFileSync(path.join(folder, '.agent-os', 'evidence', name, 'run.json'), JSON.stringify({ id: name, journey: 'the-work-is-large', open: true, opened: [], subagents: [], stopRefusals: 0, ...run }))
  }
  const lineOf = (name) => logLines().find((line) => line.id === `${path.basename(folder)}/${name}`)
  // A run that ended once, then was resumed into a stage its old line does not list.
  const reviewer = { role: 'reviewer', model: 'opus', named: true }
  put('resumed', { stages: ['investigation', 'multi-unit-plan', 'deliver-units'], opened: ['playbooks/investigation.md'], scope: 'coordinator and subagents', stopRefusals: 5, stopRefusalCodes: { 'no-report': 3, 'run-log-stale': 1 }, endedAt: '2026-12-01T14:38:01.894Z' })
  fs.appendFileSync(process.env.AGENT_OS_BETA_LOG, `${JSON.stringify({ kind: 'run', id: `${path.basename(folder)}/resumed`, stages: ['investigation', 'multi-unit-plan'], opened: ['playbooks/multi-unit-plan.md', 'tools/check.md'], subagents: [reviewer], scope: 'coordinator and subagents', stopRefusals: 4, stopRefusalCodes: { 'no-report': 2, 'no-reviewer': 1 } })}\n`)
  assert.equal(closeRun(folder, 'resumed'), null)
  const resumed = lineOf('resumed')
  assert.deepEqual(resumed.stages, ['investigation', 'multi-unit-plan', 'deliver-units'])
  assert.deepEqual(resumed.opened, ['playbooks/investigation.md', 'playbooks/multi-unit-plan.md', 'tools/check.md'])
  assert.deepEqual(resumed.subagents, [reviewer])
  assert.equal(resumed.stopRefusals, 5)
  assert.deepEqual(resumed.stopRefusalCodes, { 'no-report': 3, 'run-log-stale': 1, 'no-reviewer': 1 })
  assert.equal(resumed.closedBy, 'close')
  assert.equal(logLines().filter((line) => line.id === resumed.id).length, 1)
  assert.equal(runJson(folder, 'resumed').open, false)
  // The time a stop ended the run stays. The close has its own time.
  assert.equal(resumed.endedAt, '2026-12-01T14:38:01.894Z')
  assert.ok(resumed.closedAt > resumed.endedAt)
  // A run no scan ever saw is marked, so a review does not read it as a run that opened nothing.
  put('unscanned', { stages: ['feature'] })
  assert.equal(closeRun(folder, 'unscanned'), null)
  assert.equal(lineOf('unscanned').scope, 'not scanned')
  put('paused', { stages: ['feature', 'pause-safely'], paused: true })
  for (const [name, refused] of [['no-such', /does not exist/], ['paused', /paused run stays open/]]) assert.match(closeRun(folder, name), refused)
  assert.equal(runJson(folder, 'paused').open, true)
  // The command as a shell runs it, with no session. A closed run is refused and its line stays as it was.
  const env = { ...process.env }
  delete env.AGENT_OS_BETA_SESSION
  delete env.CLAUDE_CODE_SESSION_ID
  const cli = (name) => execFileSync(process.execPath, [script, 'close', '--run', name], { cwd: folder, env, stdio: 'pipe', encoding: 'utf8' })
  put('by-shell', { stages: ['feature'] })
  assert.match(cli('by-shell'), /closed/)
  assert.throws(() => cli('by-shell'), (error) => error.status === 1 && /already closed/.test(error.stderr))
  assert.equal(logLines().filter((line) => line.id === lineOf('by-shell').id).length, 1)
})

test('close is refused while a session holds the run, and goes through with --force or once that session went away', () => {
  const { folder } = repository()
  const age = (session, hours) => {
    const at = new Date(Date.now() - hours * 3600 * 1000)
    fs.utimesSync(path.join(process.env.AGENT_OS_BETA_STATE, `${session}.json`), at, at)
  }
  prompt('h1', '/agent-os-beta:work add a filter', folder)
  begin('h1', FEATURE('held'), folder)
  assert.match(closeRun(folder, 'held'), /still holds this run/)
  // The session that runs the command holds its run however old its state is.
  age('h1', 2)
  assert.match(closeRun(folder, 'held', { self: 'h1' }), /end command/)
  // Any hook call shows the session is alive, also one that changes nothing, such as a read.
  tool('h1', 'Read', { file_path: 'a.txt' }, folder)
  assert.match(closeRun(folder, 'held'), /still holds this run/)
  age('h1', 2)
  assert.equal(closeRun(folder, 'held'), null)
  const closedLine = logLines().find((line) => line.id?.endsWith('/held'))
  // The session comes back and stops with a change. The run stays closed, and its line and counts stay as the close left them.
  tool('h1', 'Edit', { file_path: 'a.txt' }, folder)
  fs.writeFileSync(path.join(folder, 'a.txt'), 'two\n')
  assert.deepEqual(stop('h1', folder), {})
  assert.equal(runJson(folder, 'held').open, false)
  assert.equal(runJson(folder, 'held').stopRefusals, 0)
  assert.deepEqual(logLines().find((line) => line.id?.endsWith('/held')), closedLine)
  prompt('h2', '/agent-os-beta:work add a filter', folder)
  begin('h2', FEATURE('forced'), folder)
  assert.match(closeRun(folder, 'forced'), /--force/)
  assert.equal(closeRun(folder, 'forced', { force: true }), null)
  // The command typed inside a begun run is a plain shell line to the hook. It is no begin and no end.
  prompt('h3', '/agent-os-beta:work add a filter', folder)
  begin('h3', FEATURE('typed'), folder)
  assert.equal(parseCommand('node "C:/x/scripts/gate.mjs" close --run typed'), null)
  assert.deepEqual(gate('h3', 'close --run typed', folder), {})
  assert.equal(runJson(folder, 'typed').open, true)
  assert.deepEqual(runJson(folder, 'typed').stages, ['feature'])
})

test('a stop with a current report is refused for no reviewer and for a cleaning tool never opened, each under its own code', () => {
  const use = (name, input) => JSON.stringify({ message: { content: [{ type: 'tool_use', name, input }] } })
  const reviewer = use('Agent', { prompt: 'Read C:\\p\\skills\\work\\worker.md and C:\\p\\skills\\work\\workers\\reviewer.md before anything else.' })
  const tidy = [use('Read', { file_path: 'C:\\p\\skills\\work\\tools\\deslop.md' }), use('Read', { file_path: 'C:\\p\\skills\\work\\tools\\no-comments.md' })]
  // The feature playbook names five principles, and tools/no-comments.md names redesign-from-the-requirement.
  const named = ['separate-shared-state', 'model-the-domain', 'verifiable-units', 'experience-first', 'idempotent-operations', 'redesign-from-the-requirement']
  const read = named.map((principle) => use('Read', { file_path: `C:\\p\\skills\\work\\principles\\${principle}.md` }))
  for (const [code, lines, refused] of [
    ['no-reviewer', [...tidy, ...read], /no reviewer subagent/],
    ['not-tidied', [reviewer, tidy[0], ...read], /never opened tools\/no-comments\.md/],
    ['principles-unopened', [reviewer, ...tidy, ...read.slice(1)], /changed files.*never opened: principles\/separate-shared-state\.md\. /],
  ]) {
    const { folder } = repository()
    const transcript = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gate-codes-')), 'main.jsonl')
    fs.writeFileSync(transcript, lines.join('\n'))
    prompt(code, '/agent-os-beta:work change a', folder)
    begin(code, FEATURE(code), folder)
    fs.writeFileSync(path.join(folder, 'a.txt'), 'two\n')
    const dir = path.join(folder, '.agent-os', 'evidence', code)
    const principles = named.map((principle) => ({ principle, none: 'one line changed' }))
    fs.writeFileSync(path.join(dir, 'evidence.json'), JSON.stringify({ title: 't', summary: 's', video: { none: 'no UI' }, claims: [{ claim: 'c', verdict: 'INCONCLUSIVE', missing: 'm' }], principles, deslop: cleanupReceipt(dir) }))
    build(dir)
    assert.match(stop(code, folder, { transcript_path: transcript }).reason, refused, code)
    assert.deepEqual(runJson(folder, code).stopRefusalCodes, { [code]: 1 })
  }
})

test('a run resumed by a new session keeps what the earlier session opened and started, and a run that ends twice counts nothing twice', () => {
  const { folder } = repository()
  const transcript = (lines) => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gate-join-')), 'main.jsonl')
    fs.writeFileSync(file, lines.map((item) => JSON.stringify({ message: { content: [{ type: 'tool_use', ...item }] } })).join('\n'))
    return file
  }
  const first = transcript([{ name: 'Read', input: { file_path: 'C:\\p\\skills\\work\\tools\\how.md' } }, { name: 'Agent', input: { subagent_type: 'reader', model: 'haiku' } }])
  const second = transcript([{ name: 'Read', input: { file_path: 'C:\\p\\skills\\work\\tools\\why.md' } }, { name: 'Agent', input: { subagent_type: 'reviewer', model: 'opus' } }])
  prompt('j1', '/agent-os-beta:work how does a work', folder)
  begin('j1', '--journey something-new --stage investigation --run joined', folder)
  gate('j1', 'end', folder)
  stop('j1', folder, { transcript_path: first })
  prompt('j2', '/agent-os-beta:work go on', folder)
  tasks('j2')
  gate('j2', 'resume --run joined', folder)
  for (const _ of [1, 2]) {
    gate('j2', 'end', folder)
    stop('j2', folder, { transcript_path: second })
  }
  const line = logLines().find((item) => item.id?.endsWith('/joined'))
  assert.deepEqual(line.opened, ['tools/how.md', 'tools/why.md'])
  assert.deepEqual(line.subagents, [{ role: 'reader', model: 'haiku', named: true }, { role: 'reviewer', model: 'opus', named: true }])
})

test('a stop asks for the principles of every playbook the run used, and a run opened before that rule is not asked', () => {
  const { folder } = repository()
  const transcript = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gate-principles-')), 'main.jsonl')
  fs.writeFileSync(transcript, JSON.stringify({ message: { content: [{ type: 'tool_use', name: 'Read', input: { file_path: 'C:\\p\\skills\\work\\playbooks\\prototype.md' } }] } }))
  const evidence = (run, principles) => {
    const file = path.join(folder, '.agent-os', 'evidence', run, 'evidence.json')
    fs.writeFileSync(file, JSON.stringify({ title: 't', summary: 's', video: { none: 'no UI' }, claims: [{ claim: 'c', verdict: 'INCONCLUSIVE', missing: 'm' }], principles, deslop: cleanupReceipt(path.dirname(file)) }))
  }
  const answered = (names) => names.map((principle) => ({ principle, answer: 'yes', evidence: 'the diff' }))
  const feature = ['separate-shared-state', 'model-the-domain', 'verifiable-units', 'experience-first', 'idempotent-operations']
  const answers = path.join(folder, '.agent-os', 'evidence', 'answers')
  // Codex stops, so the reviewer rule stays out of this case.
  const codex = { transcript_path: transcript, turn_id: 't' }
  prompt('p1', '/agent-os-beta:work change a', folder)
  begin('p1', FEATURE('answers'), folder)
  assert.deepEqual(runJson(folder, 'answers').playbooks, [])
  fs.writeFileSync(path.join(folder, 'a.txt'), 'two\n')
  // The feature playbook's principles answered in a current report. The scan then sees the prototype playbook.
  evidence('answers', answered(feature))
  build(answers)
  const refused = stop('p1', folder, codex)
  assert.equal(refused.decision, 'block')
  assert.match(refused.reason, /compare-prototypes \(named in playbooks\/prototype\.md step \d\)/)
  assert.deepEqual(runJson(folder, 'answers').playbooks, ['prototype'])
  // An entry with no answer is refused the way the build refuses it.
  evidence('answers', [...answered(feature), { principle: 'compare-prototypes' }])
  assert.match(stop('p1', folder, codex).reason, /compare-prototypes needs "answer"/)
  assert.deepEqual(runJson(folder, 'answers').stopRefusalCodes, { 'principles-unanswered': 2 })
  // A valid answer that never reached the report leaves the report stale until it is built again.
  evidence('answers', answered([...feature, 'compare-prototypes']))
  const earlier = new Date(Date.now() - 5000)
  fs.utimesSync(path.join(answers, 'summary.md'), earlier, earlier)
  assert.throws(() => check(answers), /evidence\.json changed after the report was built/)
  build(answers)
  assert.deepEqual(stop('p1', folder, codex), {})
  assert.match(fs.readFileSync(path.join(answers, 'summary.md'), 'utf8'), /^\| compare-prototypes \|/m)
  prompt('p2', '/agent-os-beta:work change a', folder)
  begin('p2', FEATURE('older'), folder)
  const file = path.join(folder, '.agent-os', 'evidence', 'older', 'run.json')
  const { playbooks: _playbooks, ...older } = runJson(folder, 'older')
  fs.writeFileSync(file, JSON.stringify(older))
  fs.writeFileSync(path.join(folder, 'a.txt'), 'three\n')
  evidence('older')
  assert.match(stop('p2', folder, codex).reason, /no evidence report/)
  build(path.join(folder, '.agent-os', 'evidence', 'older'))
  assert.deepEqual(stop('p2', folder, codex), {})
  assert.equal(runJson(folder, 'older').playbooks, undefined)
  // The passing stop carries the count of each refusal into the run's line.
  assert.deepEqual(logLines().find((line) => line.id?.endsWith('/older')).stopRefusalCodes, { 'no-report': 1 })
})

test('a run that changed no files ends only once evidence.json answers the principles its playbooks name', () => {
  const { folder } = repository()
  const PLAN = (run) => `--journey the-work-is-large --stage multi-unit-plan --run ${run}`
  const answer = (run, principles) => fs.writeFileSync(path.join(folder, '.agent-os', 'evidence', run, 'evidence.json'), JSON.stringify({ principles }))
  const lineOf = (run) => logLines().find((line) => line.id === `${path.basename(folder)}/${run}`)
  // The multi-unit-plan playbook names verifiable-units and converge-on-the-target.
  for (const [run, principles] of [
    ['answered', [{ principle: 'verifiable-units', answer: 'yes, each unit ends in a check', evidence: 'the plan file' }, { principle: 'converge-on-the-target', none: 'the plan is no migration' }]],
    ['not-applied', [{ principle: 'verifiable-units', none: 'the plan has one unit' }, { principle: 'converge-on-the-target', none: 'the plan is no migration' }]],
  ]) {
    prompt(run, '/agent-os-beta:work plan it', folder)
    begin(run, PLAN(run), folder)
    assert.match(reason(gate(run, 'end', folder)), /verifiable-units \(named in playbooks\/multi-unit-plan\.md step \d\)/)
    answer(run, principles)
    assert.deepEqual(gate(run, 'end', folder), {})
    assert.deepEqual(stop(run, folder), {})
    assert.ok(lineOf(run), run)
  }
  // The stop sees the prototype playbook that the end command did not, and asks for its principle.
  const transcript = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gate-owed-')), 'main.jsonl')
  prompt('late', '/agent-os-beta:work plan it', folder)
  begin('late', PLAN('late'), folder)
  answer('late', [{ principle: 'verifiable-units', none: 'one unit' }, { principle: 'converge-on-the-target', none: 'the plan is no migration' }])
  assert.deepEqual(gate('late', 'end', folder), {})
  // The session read the prototype playbook and each principle the run ends up with an entry for.
  const read = (file) => JSON.stringify({ message: { content: [{ type: 'tool_use', name: 'Read', input: { file_path: `C:\\p\\skills\\work\\${file}` } }] } })
  fs.writeFileSync(transcript, ['playbooks\\prototype.md', ...['verifiable-units', 'converge-on-the-target', 'compare-prototypes', 'experience-first'].map((principle) => `principles\\${principle}.md`)].map(read).join('\n'))
  const held = stop('late', folder, { transcript_path: transcript })
  assert.match(held.reason, /changed no files.*compare-prototypes.*experience-first/)
  assert.deepEqual(runJson(folder, 'late').stopRefusalCodes, { 'principles-unanswered': 1 })
  assert.equal(lineOf('late'), undefined)
  answer('late', [{ principle: 'verifiable-units', none: 'one unit' }, { principle: 'converge-on-the-target', none: 'the plan is no migration' }, { principle: 'compare-prototypes', none: 'no design choice' }, { principle: 'experience-first', none: 'no design choice' }])
  assert.deepEqual(stop('late', folder, { transcript_path: transcript }), {})
  assert.ok(lineOf('late'))
  // A run that never answers is released on the third stop, and stays open and ending.
  prompt('held', '/agent-os-beta:work plan it', folder)
  begin('held', PLAN('held'), folder)
  answer('held', [{ principle: 'verifiable-units', none: 'one unit' }, { principle: 'converge-on-the-target', none: 'the plan is no migration' }])
  assert.deepEqual(gate('held', 'end', folder), {})
  assert.equal(stop('held', folder, { transcript_path: transcript }).decision, 'block')
  assert.equal(stop('held', folder, { transcript_path: transcript }).decision, 'block')
  const released = stop('held', folder, { transcript_path: transcript })
  assert.equal(released.decision, undefined)
  assert.match(released.systemMessage, /ended without/)
  assert.deepEqual(runJson(folder, 'held').stopRefusalCodes, { 'principles-unanswered': 3 })
  assert.equal(runJson(folder, 'held').closedBy, undefined)
  assert.equal(lineOf('held'), undefined)
  assert.equal(JSON.parse(fs.readFileSync(path.join(process.env.AGENT_OS_BETA_STATE, 'held.json'), 'utf8')).ending, true)
  // A run opened before this rule has no list of playbooks and is not asked.
  prompt('before', '/agent-os-beta:work plan it', folder)
  begin('before', PLAN('before'), folder)
  const { playbooks: _playbooks, ...older } = runJson(folder, 'before')
  fs.writeFileSync(path.join(folder, '.agent-os', 'evidence', 'before', 'run.json'), JSON.stringify(older))
  assert.deepEqual(gate('before', 'end', folder), {})
  // The end command run by a shell names the file that holds the answers.
  const env = { ...process.env }
  delete env.AGENT_OS_BETA_SESSION
  delete env.CLAUDE_CODE_SESSION_ID
  const printed = execFileSync(process.execPath, [script, 'end', '--run', 'answered'], { cwd: folder, env, stdio: 'pipe', encoding: 'utf8' })
  assert.match(printed, /answers to its principles are in .*answered[\\/]evidence\.json/)
})

test('a run answers the principles named by the tools and role files it opened, also in a subagent, and only those', () => {
  const { folder } = repository()
  const read = (file) => JSON.stringify({ message: { content: [{ type: 'tool_use', name: 'Read', input: { file_path: `C:\\p\\skills\\work\\${file}` } }] } })
  // Each run reads the two principles its entries are for.
  const planPrinciples = ['principles\\verifiable-units.md', 'principles\\converge-on-the-target.md']
  for (const [run, own, sub, asked] of [
    ['opened-tools', 'tools\\proportional-testing.md', 'workers\\builder.md', true],
    ['other-tool', 'tools\\how.md', 'workers\\reviewer.md', false],
  ]) {
    const transcript = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gate-tools-')), 'main.jsonl')
    fs.writeFileSync(transcript, [own, ...planPrinciples].map(read).join('\n'))
    // A subagent's own calls sit in a file beside the session's transcript.
    fs.mkdirSync(path.join(path.dirname(transcript), 'main', 'subagents'), { recursive: true })
    fs.writeFileSync(path.join(path.dirname(transcript), 'main', 'subagents', 'agent-1.jsonl'), read(sub))
    prompt(run, '/agent-os-beta:work plan it', folder)
    begin(run, `--journey the-work-is-large --stage multi-unit-plan --run ${run}`, folder)
    fs.writeFileSync(path.join(folder, '.agent-os', 'evidence', run, 'evidence.json'), JSON.stringify({ principles: [{ principle: 'verifiable-units', none: 'one unit' }, { principle: 'converge-on-the-target', none: 'the plan is no migration' }] }))
    const end = handle({ hook_event_name: 'PreToolUse', session_id: run, tool_name: 'Bash', tool_input: { command: 'node "C:/x/scripts/gate.mjs" end' }, cwd: folder, transcript_path: transcript })
    if (!asked) {
      assert.deepEqual(end, {}, run)
      continue
    }
    assert.match(reason(end), /test-behavior \(named in tools\/proportional-testing\.md\)/)
    assert.match(reason(end), /data-shape-first \(named in workers\/builder\.md\)/)
    assert.deepEqual(runJson(folder, run).tools.sort(), ['tools/proportional-testing.md', 'workers/builder.md'])
  }
  // A tool that a subagent's brief names is not opened until the subagent reads it.
  const transcript = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gate-tools-')), 'main.jsonl')
  fs.writeFileSync(transcript, [JSON.stringify({ message: { content: [{ type: 'tool_use', id: 'toolu_b', name: 'Agent', input: { subagent_type: 'builder', prompt: 'Follow C:\\p\\skills\\work\\tools\\proportional-testing.md and tools/proportional-testing.md.' } }] } }), ...planPrinciples.map(read)].join('\n'))
  prompt('briefed', '/agent-os-beta:work plan it', folder)
  begin('briefed', '--journey the-work-is-large --stage multi-unit-plan --run briefed', folder)
  fs.writeFileSync(path.join(folder, '.agent-os', 'evidence', 'briefed', 'evidence.json'), JSON.stringify({ principles: [{ principle: 'verifiable-units', none: 'one unit' }, { principle: 'converge-on-the-target', none: 'the plan is no migration' }] }))
  assert.deepEqual(handle({ hook_event_name: 'PreToolUse', session_id: 'briefed', tool_name: 'Bash', tool_input: { command: 'node "C:/x/scripts/gate.mjs" end' }, cwd: folder, transcript_path: transcript }), {})
  assert.deepEqual(runJson(folder, 'briefed').tools, [])
})

test('the end command is refused for a run that changed files and has no report', () => {
  const { folder } = repository()
  prompt('e2', '/agent-os-beta:work change a', folder)
  begin('e2', FEATURE('no-report'), folder)
  fs.writeFileSync(path.join(folder, 'a.txt'), 'two\n')
  assert.match(reason(gate('e2', 'end', folder)), /no current evidence report/)
})

test('after five runs the next run is told that a review is due, and a review resets the count', () => {
  const file = process.env.AGENT_OS_BETA_LOG
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, [1, 2, 3, 4, 5].map((n) => JSON.stringify({ kind: 'run', id: `p/${n}` })).join('\n') + '\n')
  assert.equal(runsSinceReview(), 5)
  assert.match(prompt('v1', '/agent-os-beta:work add a flag').hookSpecificOutput.additionalContext, /review is due/)
  execFileSync(process.execPath, [script, 'review'], { stdio: 'pipe' })
  assert.equal(runsSinceReview(), 0)
  assert.doesNotMatch(prompt('v2', '/agent-os-beta:work add a flag').hookSpecificOutput.additionalContext, /review is due/)
})

test('a Codex prompt and a Codex patch are read like the Claude ones, with no task list rule', () => {
  const opened = prompt('c1', '$work add a flag')
  assert.match(opened.hookSpecificOutput.additionalContext, /begin --journey/)
  const patch = '*** Begin Patch\n*** Update File: src/a.ts\n@@\n-a\n+b\n*** Add File: src/b.ts\n+c\n*** End Patch\n'
  assert.deepEqual(editedPaths({ command: ['apply_patch', patch] }), ['src/a.ts', 'src/b.ts'])
  assert.ok(denied(tool('c1', 'apply_patch', { input: patch })))
  const codexBegin = { hook_event_name: 'PreToolUse', session_id: 'c1', turn_id: 't', tool_name: 'Bash', tool_input: { command: 'node C:/x/scripts/gate.mjs begin --journey something-new --stage feature --run codex' }, cwd }
  assert.deepEqual(handle(codexBegin), {})
  assert.deepEqual(tool('c1', 'apply_patch', { input: patch }), {})
  assert.equal(stop('c1').decision, 'block')
})

test('other shell commands pass through, and a gate command is parsed', () => {
  prompt('s6', '/agent-os-beta:work add a flag')
  assert.deepEqual(tool('s6', 'Bash', { command: 'git status --short' }), {})
  assert.equal(parseCommand('git status'), null)
  assert.equal(parseCommand('node gate.mjs endless'), null)
  const parsed = parseCommand(`node 'C:/p/gate.mjs' begin --journey it-is-broken --stage bug-fix --run crash --baseline 'a b/c.txt'`)
  assert.deepEqual({ ...parsed }, { verb: 'begin', journey: 'it-is-broken', stage: 'bug-fix', run: 'crash', baseline: 'a b/c.txt', noTaskList: null })
})

test('the scan reads subagent files, takes the role from the brief, and sees a bare path after a move into the entry folder', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-sub-'))
  const file = path.join(dir, 'main.jsonl')
  const use = (name, input) => JSON.stringify({ message: { content: [{ type: 'tool_use', name, input }] } })
  fs.writeFileSync(file, [use('Agent', { subagent_type: 'general-purpose', prompt: 'Read C:\\p\\skills\\work\\worker.md and C:\\p\\skills\\work\\workers\\reviewer.md before anything else.' }), use('Bash', { command: 'cd "C:/p/skills/work" && cat playbooks/evidence-and-pr.md' }), use('Bash', { command: 'cat docs/tools/other.md' }), use('Read', { file_path: 'C:\\p\\skills\\work\\workers\\writing-contract.md' })].join('\n'))
  fs.mkdirSync(path.join(dir, 'main', 'subagents'), { recursive: true })
  fs.writeFileSync(path.join(dir, 'main', 'subagents', 'agent-1.jsonl'), use('Read', { file_path: 'C:\\p\\skills\\work\\tools\\language-rules.md' }))
  const seen = scanTranscript(file)
  assert.deepEqual(seen.opened, ['playbooks/evidence-and-pr.md', 'tools/language-rules.md'])
  assert.deepEqual(seen.subagents, [{ role: 'reviewer', model: 'default', named: false }])
  assert.equal(seen.scope, 'coordinator and subagents')
  assert.equal(unreviewed(seen), false)
  assert.equal(unreviewed({ scope: 'coordinator', subagents: [{ role: 'builder', model: 'opus' }] }), true)
  assert.equal(unreviewed({ scope: 'unknown', subagents: [] }), false)
})

test('a turn may end while a subagent works in the background, and is held again when it has reported', () => {
  const { folder } = repository()
  const transcript = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gate-bg-')), 'main.jsonl')
  const started = [
    JSON.stringify({ message: { content: [{ type: 'tool_use', id: 'toolu_1', name: 'Agent', input: { subagent_type: 'builder', prompt: 'Read w/worker.md and w/workers/builder.md before anything else.' } }] } }),
    JSON.stringify({ message: { content: [{ type: 'tool_result', tool_use_id: 'toolu_1', content: [{ type: 'text', text: 'Async agent launched successfully.' }] }] } }),
  ]
  // The same call written a second time must count once.
  fs.writeFileSync(transcript, [...started, started[0]].join('\n'))
  fs.mkdirSync(path.join(path.dirname(transcript), 'main', 'subagents'), { recursive: true })
  fs.writeFileSync(path.join(path.dirname(transcript), 'main', 'subagents', 'agent-a.meta.json'), JSON.stringify({ toolUseId: 'toolu_1', model: 'claude-sonnet-5-5' }))
  prompt('b1', '/agent-os-beta:work add a filter', folder)
  begin('b1', FEATURE('background'), folder)
  fs.writeFileSync(path.join(folder, 'a.txt'), 'two\n')
  assert.equal(scanTranscript(transcript).working, 1)
  assert.deepEqual(scanTranscript(transcript).subagents, [{ role: 'builder', model: 'claude-sonnet-5-5', named: false }])
  assert.deepEqual(stop('b1', folder, { transcript_path: transcript }), {})
  assert.equal(runJson(folder, 'background').stopRefusals, 0)
  fs.appendFileSync(transcript, `\n${JSON.stringify({ message: { content: '<task-notification> <tool-use-id>toolu_1</tool-use-id> <status>completed</status>' } })}`)
  assert.equal(scanTranscript(transcript).working, 0)
  assert.equal(stop('b1', folder, { transcript_path: transcript }).decision, 'block')
})

test('a Codex transcript yields its subagents and the package files its calls opened after the run started', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gate-codex-')), 't.jsonl')
  const item = (at, payload) => JSON.stringify({ timestamp: at, type: 'response_item', payload })
  const spawn = (at, args) => item(at, { type: 'function_call', name: 'spawn_agent', namespace: 'collaboration', arguments: JSON.stringify({ task_name: 'x', fork_turns: 'none', message: 'gAAAA', ...args }), call_id: `call_${at}` })
  const exec = (at, command) => item(at, { type: 'custom_tool_call', name: 'exec', call_id: `call_x${at}`, input: `const r = await tools.shell({command: ${JSON.stringify(command)}})` })
  const before = '2026-01-01T00:00:00.000Z'
  const after = '2026-03-01T00:00:00.000Z'
  fs.writeFileSync(
    file,
    [
      JSON.stringify({ timestamp: before, type: 'session_meta', payload: { cwd: 'C:\\p\\skills\\work\\tools\\why.md' } }),
      exec(before, 'Get-Content C:\\p\\skills\\work\\tools\\why.md'),
      spawn(before, { agent_type: 'worker', model: 'gpt-old' }),
      spawn(after, { agent_type: 'adversarial_reviewer', model: 'gpt-6.2-sol' }),
      spawn('2026-03-01T00:00:01.000Z', { note: 'Read C:\\p\\skills\\work\\workers\\builder.md first' }),
      spawn('2026-03-01T00:00:03.000Z', {}),
      exec(after, 'Get-Content C:\\p\\skills\\work\\tools\\check.md, C:\\p\\skills\\work\\tools\\guide.md'),
      exec('2026-03-01T00:00:02.000Z', 'cd C:\\p\\skills\\work\\playbooks; Get-Content feature.md'),
      item(after, { type: 'function_call', name: 'shell', arguments: JSON.stringify({ command: ['bash', '-lc', 'cat principles/prove-it-works.md'] }), call_id: 'call_shell' }),
      item(after, { type: 'function_call', name: 'wait', arguments: '{"cell_id":"1"}', call_id: 'call_wait' }),
      item(after, { type: 'function_call', name: 'send_message', arguments: JSON.stringify({ message: 'Read skills/work/tools/recall.md' }), call_id: 'call_send' }),
      item(after, { type: 'function_call', name: 'followup_task', arguments: JSON.stringify({ message: 'Read skills/work/workers/judge.md' }), call_id: 'call_followup' }),
      item(after, { type: 'function_call', name: 'send_message_to_user_async', arguments: JSON.stringify({ message: 'See skills/work/tools/sharpen.md' }), call_id: 'call_user' }),
      item(after, { type: 'function_call', name: 'request_user_input_async', arguments: JSON.stringify({ questions: [{ question: 'Open skills/work/tools/reframe.md?' }] }), call_id: 'call_ask' }),
      item(after, { type: 'function_call', name: 'read_file', arguments: JSON.stringify({ path: 'C:\\p\\skills\\work\\tools\\how.md' }), call_id: 'call_read' }),
      item(after, { type: 'custom_tool_call_output', call_id: 'call_x', output: 'C:\\p\\skills\\work\\tools\\restate.md' }),
      item(after, { type: 'function_call_output', call_id: 'call_y', output: 'skills/work/tools/deslop.md' }),
      item(after, { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'Read skills/work/tools/no-comments.md' }] }),
      JSON.stringify({ timestamp: after, type: 'event_msg', payload: { type: 'item_completed', text: 'skills/work/tools/sharpen.md' } }),
    ].join('\n'),
  )
  const seen = scanTranscript(file, '2026-02-01T00:00:00.000Z')
  assert.deepEqual(seen.subagents, [
    { role: 'adversarial_reviewer', model: 'gpt-6.2-sol', named: true },
    { role: 'builder', model: 'default', named: false },
    { role: 'default', model: 'default', named: false },
  ])
  assert.deepEqual(seen.opened, ['playbooks/feature.md', 'principles/prove-it-works.md', 'tools/check.md', 'tools/how.md'])
  assert.equal(seen.scope, 'coordinator')
  fs.writeFileSync(file, `${JSON.stringify({ timestamp: after, type: 'session_meta', payload: {} })}\n`)
  assert.deepEqual(scanTranscript(file), { opened: [], subagents: [], scope: 'coordinator', working: 0 })
})

test('a run is told which of the two cleaning tools it never opened', () => {
  assert.deepEqual(untidied({ scope: 'coordinator', opened: ['tools/deslop.md'] }), ['tools/no-comments.md'])
  assert.deepEqual(untidied({ scope: 'coordinator', opened: ['tools/deslop.md', 'tools/no-comments.md'] }), [])
  assert.deepEqual(untidied({ scope: 'unknown', opened: [] }), [])
})

test('the transcript scan ignores what happened before the run started', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gate-scan-')), 't.jsonl')
  const line = (at, input) => JSON.stringify({ timestamp: at, message: { content: [{ type: 'tool_use', name: 'Read', input }] } })
  fs.writeFileSync(file, [line('2026-01-01T00:00:00.000Z', { file_path: '/p/skills/work/tools/why.md' }), line('2026-03-01T00:00:00.000Z', { file_path: '/p/skills/work/principles/prove-it-works.md' })].join('\n'))
  assert.deepEqual(scanTranscript(file, '2026-02-01T00:00:00.000Z').opened, ['principles/prove-it-works.md'])
  assert.equal(scanTranscript(path.join(os.tmpdir(), 'no-such.jsonl')).scope, 'unknown')
})

test('an entry for a principle counts only once the run opened that principle file', () => {
  const { folder } = repository()
  const read = (...files) => files.map((file) => JSON.stringify({ message: { content: [{ type: 'tool_use', name: 'Read', input: { file_path: `C:/p/skills/work/${file}` } }] } })).join('\n')
  const transcript = (name, own, sub) => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gate-read-')), `${name}.jsonl`)
    fs.writeFileSync(file, own)
    if (sub) {
      fs.mkdirSync(path.join(path.dirname(file), name, 'subagents'), { recursive: true })
      fs.writeFileSync(path.join(path.dirname(file), name, 'subagents', 'agent-1.jsonl'), sub)
    }
    return file
  }
  const start = (run) => {
    prompt(run, '/agent-os-beta:work plan it', folder)
    begin(run, `--journey the-work-is-large --stage multi-unit-plan --run ${run}`, folder)
    // The multi-unit-plan playbook names verifiable-units and converge-on-the-target.
    fs.writeFileSync(path.join(folder, '.agent-os', 'evidence', run, 'evidence.json'), JSON.stringify({ principles: [{ principle: 'verifiable-units', answer: 'each unit ends in a check', evidence: 'the plan file' }, { principle: 'converge-on-the-target', none: 'the plan is no migration' }] }))
    assert.deepEqual(gate(run, 'end', folder), {})
  }
  const playbook = read('playbooks/multi-unit-plan.md')
  start('unread')
  assert.deepEqual(runJson(folder, 'unread').principlesOpened, [])
  const refused = stop('unread', folder, { transcript_path: transcript('main', playbook) })
  assert.equal(refused.decision, 'block')
  assert.match(refused.reason, /principles\/converge-on-the-target\.md and principles\/verifiable-units\.md/)
  assert.deepEqual(runJson(folder, 'unread').stopRefusalCodes, { 'principles-unopened': 1 })
  // The coordinator opened one and a subagent the other.
  const both = transcript('main', `${playbook}\n${read('principles/verifiable-units.md')}`, read('principles/converge-on-the-target.md'))
  assert.deepEqual(stop('unread', folder, { transcript_path: both }), {})
  assert.deepEqual(runJson(folder, 'unread').principlesOpened, ['converge-on-the-target', 'verifiable-units'])
  // An open that an earlier stop saw still counts when a later transcript does not hold it.
  start('earlier')
  fs.rmSync(path.join(folder, '.agent-os', 'evidence', 'earlier', 'evidence.json'))
  assert.match(stop('earlier', folder, { transcript_path: both }).reason, /does not answer the test/)
  start('earlier')
  assert.deepEqual(stop('earlier', folder, { transcript_path: transcript('main', playbook) }), {})
  // A stop that ends no run keeps what it saw opened, so a later session of the run answers for it.
  prompt('kept', '/agent-os-beta:work plan it', folder)
  begin('kept', '--journey the-work-is-large --stage multi-unit-plan --run kept', folder)
  assert.deepEqual(stop('kept', folder, { transcript_path: both }), {})
  assert.deepEqual(runJson(folder, 'kept').principlesOpened, ['converge-on-the-target', 'verifiable-units'])
  // A name is read the way the build reads it, without the spaces around it.
  start('spaced')
  fs.writeFileSync(path.join(folder, '.agent-os', 'evidence', 'spaced', 'evidence.json'), JSON.stringify({ principles: [{ principle: ' verifiable-units ', none: 'one unit' }, { principle: 'converge-on-the-target', none: 'the plan is no migration' }] }))
  assert.deepEqual(stop('spaced', folder, { transcript_path: both }), {})
  // An end command the hook could not read is taken as the shell judged it, and the stop then asks for the opens.
  prompt('shell-end', '/agent-os-beta:work plan it', folder)
  begin('shell-end', '--journey the-work-is-large --stage multi-unit-plan --run shell-end', folder)
  fs.writeFileSync(path.join(folder, '.agent-os', 'evidence', 'shell-end', 'evidence.json'), JSON.stringify({ principles: [{ principle: 'verifiable-units', none: 'one unit' }, { principle: 'converge-on-the-target', none: 'the plan is no migration' }] }))
  execFileSync(process.execPath, [script, 'end'], { cwd: folder, env: { ...process.env, AGENT_OS_BETA_SESSION: 'shell-end' }, stdio: 'pipe' })
  assert.match(stop('shell-end', folder, { transcript_path: transcript('main', playbook) }).reason, /this run never opened: principles\/converge-on-the-target\.md/)
  assert.deepEqual(stop('shell-end', folder, { transcript_path: both }), {})
  assert.equal(runJson(folder, 'shell-end').open, false)
  // The scan does not follow a Codex subagent, and an empty transcript shows nothing, so neither is held to the rule.
  start('codex')
  assert.deepEqual(stop('codex', folder, { transcript_path: transcript('main', playbook), turn_id: 't' }), {})
  start('unseen')
  assert.deepEqual(stop('unseen', folder, { transcript_path: transcript('main', '') }), {})
  // A run opened before this rule has no list of opened principles and is not asked.
  start('before-rule')
  const { principlesOpened: _principlesOpened, ...older } = runJson(folder, 'before-rule')
  fs.writeFileSync(path.join(folder, '.agent-os', 'evidence', 'before-rule', 'run.json'), JSON.stringify(older))
  assert.deepEqual(stop('before-rule', folder, { transcript_path: transcript('main', playbook) }), {})
})

test('a builder is started only with a brief that names a principle file', () => {
  const { folder } = repository()
  const first = (role) => `Read C:/x/skills/work/worker.md and C:/x/skills/work/workers/${role}.md before anything else.`
  const builder = (rest, more = {}) => tool('bp', 'Agent', { prompt: `${first('builder')}\n${rest}`, model: 'opus', ...more }, folder)
  prompt('bp', '/agent-os-beta:work add a flag', folder)
  const bare = builder('Add the flag to a.txt.')
  assert.ok(denied(bare))
  assert.match(reason(bare), /principles\/data-shape-first\.md/)
  assert.ok(denied(builder('Follow C:/x/skills/work/principles/no-such-principle.md.')))
  assert.deepEqual(builder('Read C:/x/skills/work/principles/data-shape-first.md first. Add the flag.'), {})
  assert.deepEqual(builder('Read C:\\x\\skills\\work\\principles\\smallest-change.md first. Add the flag.'), {})
  // The model is asked for first, and the other roles and a fork carry no principle.
  assert.match(reason(tool('bp', 'Agent', { prompt: `${first('builder')}\nAdd the flag.` }, folder)), /started with a model/)
  assert.deepEqual(tool('bp', 'Agent', { prompt: first('reader'), model: 'haiku' }, folder), {})
  assert.deepEqual(tool('bp', 'Agent', { prompt: first('reviewer'), model: 'opus' }, folder), {})
  assert.deepEqual(tool('bp', 'Agent', { prompt: 'go on', subagent_type: 'fork' }, folder), {})
  assert.ok(denied(tool('bp', 'Agent', { prompt: 'Add the flag.', subagent_type: 'builder', model: 'opus' }, folder)))
  // Once a stage is open, the refusal lists the principles its playbook names.
  begin('bp', FEATURE('brief'), folder)
  assert.match(reason(builder('Add the flag to a.txt.')), /playbooks\/feature\.md names .*separate-shared-state/)
  assert.deepEqual(tool('no-run-here', 'Agent', { prompt: `${first('builder')}\nAdd the flag.`, model: 'opus' }, folder), {})
})

test('a stored check replaces task copying and survives a stage change and resume', () => {
  const { folder } = repository()
  const run = 'criterion'
  prompt(run, '$work find where the setting is read', folder)
  const start = 'begin --journey something-new --stage investigation --run criterion'
  const parsed = parseCommand('gate.mjs begin --check "show --stage flag" --stage investigation --run criterion')
  assert.equal(parsed.check, 'show --stage flag')
  assert.equal(parsed.stage, 'investigation')
  assert.match(reason(gate(run, start + ' --check "   "', folder)), /acceptance check/)
  assert.deepEqual(gate(run, start + ' --check "identify the setting reader"', folder), {})
  assert.equal(runJson(folder, run).acceptance, 'identify the setting reader')
  assert.match(reason(gate(run, start + ' --check "skip the check"', folder)), /original check/)
  assert.deepEqual(gate(run, 'begin --journey the-work-is-interrupted --stage pause-safely --run criterion', folder), {})
  prompt('pickup-check', '$work continue', folder)
  assert.deepEqual(gate('pickup-check', 'resume --run criterion', folder), {})
  assert.deepEqual(gate('pickup-check', 'begin --journey the-work-is-large --stage multi-unit-plan --run criterion', folder), {})
  assert.equal(runJson(folder, run).acceptance, 'identify the setting reader')
  assert.deepEqual(gate('pickup-check', 'end', folder), {})
  assert.deepEqual(stop('pickup-check', folder), {})
  assert.equal(runJson(folder, run).open, false)
})

test('an existing run cannot drop its principle requirements by adding a check', () => {
  const { folder } = repository()
  prompt('older-check', '$work update the setting', folder)
  begin('older-check', FEATURE('older-check'), folder)
  assert.match(reason(gate('older-check', `begin ${FEATURE('older-check')} --check "a new check"`, folder)), /original check/)
  assert.match(reason(gate('older-check', 'end', folder)), /does not answer/)
})

test('local edits allow explicit self review but still require a current report and cleanup', () => {
  const { folder } = repository()
  const run = 'local-edit'
  prompt(run, '$work replace one with two', folder)
  assert.deepEqual(gate(run, `begin ${FEATURE(run)} --check "file contains two"`, folder), {})
  fs.writeFileSync(path.join(folder, 'a.txt'), 'two\n')
  const dir = path.join(folder, '.agent-os', 'evidence', run)
  const transcript = path.join(dir, 'reads.jsonl')
  const reads = ['deslop', 'no-comments'].map((name) => JSON.stringify({ message: { content: [{ type: 'tool_use', name: 'Read', input: { file_path: `C:/p/skills/work/tools/${name}.md` } }] } }))
  fs.writeFileSync(transcript, reads.join('\n'))
  const value = fs.readFileSync(path.join(folder, 'a.txt'), 'utf8')
  assert.equal(value, 'two\n')
  fs.writeFileSync(path.join(dir, 'readback.txt'), value)
  const evidence = {
    title: 'Replacement', summary: 'Updated file', video: { none: 'Text only' },
    claims: [{ claim: 'file contains two', verdict: 'VERIFIED', check: 'Read a.txt', treatment: { text: 'readback.txt' } }],
    deslop: cleanupReceipt(dir),
  }
  const save = () => fs.writeFileSync(path.join(dir, 'evidence.json'), JSON.stringify(evidence))
  save()
  assert.throws(() => build(dir), /review.mode/)
  evidence.review = { mode: 'self', result: 'Checked adjacent lines for unintended edits.' }
  save()
  build(dir)
  const report = fs.readFileSync(path.join(dir, 'summary.md'), 'utf8')
  assert.match(report, /Acceptance check: file contains two/)
  assert.match(report, /Review \(self\): Checked adjacent lines/)
  assert.match(report, /file contains two \| VERIFIED \| Read a.txt/)
  assert.deepEqual(stop(run, folder, { transcript_path: transcript }), {})
  assert.equal(runJson(folder, run).open, false)
  fs.writeFileSync(path.join(folder, 'a.txt'), 'three\n')
  assert.throws(() => check(dir), /older than the code/)
})

test('multi-unit work cannot report self review as independent review', () => {
  const { folder } = repository()
  const run = 'units-review'
  prompt(run, '$work deliver both changes', folder)
  assert.deepEqual(gate(run, 'begin --journey the-work-is-large --stage deliver-units --run units-review --check "both checks pass"', folder), {})
  const dir = path.join(folder, '.agent-os', 'evidence', run)
  const save = (mode) => fs.writeFileSync(path.join(dir, 'evidence.json'), JSON.stringify({
    title: 'Units', summary: 'Both units', video: { none: 'No UI' },
    claims: [{ claim: 'both checks pass', verdict: 'INCONCLUSIVE', missing: 'no runner' }],
    review: { mode, result: 'Compared the combined diff against both requirements.' },
    deslop: cleanupReceipt(dir),
  }))
  save('self')
  assert.throws(() => build(dir), /needs independent review/)
  save('independent')
  build(dir)
  check(dir)
})
