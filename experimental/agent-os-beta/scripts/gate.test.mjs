// Run: node --test experimental/agent-os-beta/scripts/gate.test.mjs
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

process.env.AGENT_OS_BETA_STATE = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-state-'))
process.env.AGENT_OS_BETA_LOG = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gate-log-')), 'runs.jsonl')
const { handle, parseCommand, editedPaths, scanTranscript, runsSinceReview, unreviewed, untidied } = await import('./gate.mjs')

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
const runJson = (at, run) => JSON.parse(fs.readFileSync(path.join(at, '.agent-os', 'evidence', run, 'run.json'), 'utf8'))
const logLines = () => (fs.existsSync(process.env.AGENT_OS_BETA_LOG) ? fs.readFileSync(process.env.AGENT_OS_BETA_LOG, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)) : [])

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

test('a change in another worktree of the repository counts, by edit and by shell', () => {
  const { folder, run } = repository()
  const other = `${folder}-unit`
  run('worktree', 'add', '-q', '-b', 'unit', other)
  prompt('w1', '/agent-os-beta:work change a', folder)
  begin('w1', FEATURE('worktree'), folder)
  assert.deepEqual(stop('w1', folder), {})
  fs.writeFileSync(path.join(other, 'a.txt'), 'two\n')
  assert.equal(stop('w1', folder).decision, 'block')
  prompt('w2', '/agent-os-beta:work change a', folder)
  begin('w2', FEATURE('worktree-edit'), folder)
  tool('w2', 'Edit', { file_path: path.join(other, 'b.txt') }, folder)
  assert.equal(stop('w2', folder).decision, 'block')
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
  const lines = logLines().filter((line) => line.id?.endsWith('/answer'))
  assert.equal(lines.length, 1)
  assert.deepEqual(lines[0].opened, ['playbooks/investigation.md', 'tools/how.md'])
  assert.deepEqual(lines[0].subagents, [{ role: 'reader', model: 'haiku', named: true }])
  assert.equal(lines[0].journey, 'something-new')
  assert.equal(runJson(folder, 'answer').open, false)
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

test('a gate command the hook could not read is picked up from the file the script leaves', () => {
  const { folder } = repository()
  prompt('p1', '$work change a', folder)
  assert.ok(denied(tool('p1', 'apply_patch', { input: '*** Begin Patch\n*** Update File: a.txt\n*** End Patch\n' }, folder)))
  assert.throws(() => execFileSync(process.execPath, [script, 'begin', '--journey', 'no-such', '--stage', 'feature', '--run', 'x'], { cwd: folder, stdio: 'pipe' }))
  execFileSync(process.execPath, [script, 'begin', '--journey', 'something-new', '--stage', 'feature', '--run', 'pending'], { cwd: folder, stdio: 'pipe' })
  const codex = { hook_event_name: 'PreToolUse', session_id: 'p1', turn_id: 't', tool_name: 'apply_patch', tool_input: { input: '*** Begin Patch\n*** Update File: a.txt\n*** End Patch\n' }, cwd: folder }
  assert.deepEqual(handle(codex), {})
  assert.equal(fs.existsSync(path.join(folder, '.agent-os', 'evidence', '.gate.json')), false)
  assert.equal(runJson(folder, 'pending').stage, 'feature')
})

test('the scan reads subagent files, takes the role from the brief, and sees a bare path after a move into the entry folder', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-sub-'))
  const file = path.join(dir, 'main.jsonl')
  const use = (name, input) => JSON.stringify({ message: { content: [{ type: 'tool_use', name, input }] } })
  fs.writeFileSync(file, [use('Agent', { subagent_type: 'general-purpose', prompt: 'Read C:\\p\\skills\\work\\worker.md and C:\\p\\skills\\work\\workers\\reviewer.md before anything else.' }), use('Bash', { command: 'cd "C:/p/skills/work" && cat playbooks/evidence-and-pr.md' }), use('Bash', { command: 'cat docs/tools/other.md' })].join('\n'))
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

test('a transcript of another shape still yields the package files it names', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gate-codex-')), 't.jsonl')
  fs.writeFileSync(file, `${JSON.stringify({ type: 'item.completed', item: { type: 'command_execution', command: 'Get-Content .agents/skills/work/tools/restate.md, .agents\\\\skills\\\\work\\\\playbooks\\\\feature.md' } })}\n`)
  assert.deepEqual(scanTranscript(file).opened, ['playbooks/feature.md', 'tools/restate.md'])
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
