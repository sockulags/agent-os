import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { handle, repository, script, runJson, denied } from './gate-fixture.mjs'
import { translate } from './agy-hook.mjs'

const cli = (cwd, env, ...args) => {
  const clean = { ...process.env }
  for (const key of ['AGENT_OS_BETA_SESSION', 'AGENT_OS_BETA_HOST', 'CLAUDE_CODE_SESSION_ID', 'CODEX_THREAD_ID']) delete clean[key]
  return spawnSync(process.execPath, [script, ...args], { cwd, env: { ...clean, ...env }, encoding: 'utf8' })
}
const args = name => ['begin', '--journey', 'something-new', '--stage', 'feature', '--run', name, '--check', 'check-' + name]
const receipt = name => ['receipt', '--run', name, '--stage', 'feature']
function client(cwd, id, codex = false) {
  const event = { cwd, session_id: id, ...(codex ? { turn_id: 'turn' } : {}) }
  const env = codex ? { CODEX_THREAD_ID: id } : { CLAUDE_CODE_SESSION_ID: id }
  const tool = (tool_name, tool_input) => handle({ ...event, hook_event_name: 'PreToolUse', tool_name, tool_input })
  return {
    open: goal => handle({ ...event, hook_event_name: 'UserPromptSubmit', prompt: '$work ' + goal }),
    cli: (...args) => cli(cwd, env, ...args),
    shell: command => tool('Bash', { command }),
    edit: file_path => tool('Edit', { file_path }),
    stop: () => handle({ ...event, hook_event_name: 'Stop' }),
  }
}

test('no host, ambiguous host or missing prompt cannot leave a command for another hook', () => {
  const { folder } = repository()
  const b = client(folder, 'b')
  b.open('normalise')
  b.shell('node gate.mjs ' + args('normalise').join(' '))
  for (const env of [{}, { AGENT_OS_BETA_SESSION: 'b' }, { CODEX_THREAD_ID: 'absent' }, { CLAUDE_CODE_SESSION_ID: 'b', CODEX_THREAD_ID: 'absent' }]) {
    const result = cli(folder, env, ...args('studio'))
    assert.equal(result.status, 1)
    assert.match(result.stderr, /session/i)
  }
  b.stop()
  assert.equal(fs.existsSync(path.join(folder, '.agent-os/evidence/studio/run.json')), false)
  assert.equal(b.cli(...receipt('normalise')).status, 0)
})

test('cross-host IDs, linked trees and interleaved hooks cannot steal a stage or acknowledge it', () => {
  const { folder, run } = repository()
  const linked = folder + '-codex'
  run('worktree', 'add', '-q', '-b', 'studio', linked)
  const a = client(linked, 'same', true)
  const b = client(folder, 'same')
  b.open('normalise')
  b.shell('node gate.mjs ' + args('normalise').join(' '))
  a.open('studio')
  a.shell('node "$G" begin')
  b.shell('git status')
  assert.equal(a.cli(...args('studio')).status, 0)
  assert.equal(a.cli(...receipt('studio')).status, 1)
  b.stop()
  b.shell('git status')
  assert.equal(fs.existsSync(path.join(folder, '.agent-os/evidence/studio/run.json')), false)
  a.shell('git status')
  const first = JSON.parse(a.cli(...receipt('studio')).stdout)
  assert.equal(first.host, 'codex')
  assert.ok(first.requestId)
  assert.equal(b.cli(...receipt('studio')).status, 1)
  assert.equal(b.cli(...receipt('normalise')).status, 0)
  const studio = runJson(folder, 'studio')
  assert.deepEqual([studio.goal, studio.acceptance, Object.keys(studio.trees).length], ['studio', 'check-studio', 1])
  assert.equal(a.cli(...args('studio')).status, 0)
  assert.equal(a.cli(...receipt('studio')).status, 1)
  a.shell('git status')
  assert.notEqual(JSON.parse(a.cli(...receipt('studio')).stdout).requestId, first.requestId)
  assert.equal(a.cli(...args('other')).status, 1)
  assert.ok(denied(a.shell('node gate.mjs ' + args('other').join(' '))))
})

test('parallel sessions must use different worktrees, including shell commands and Gemini edits', () => {
  const { folder, run } = repository()
  const linked = folder + '-other'
  run('worktree', 'add', '-q', '-b', 'other', linked)
  const a = client(folder, 'owner')
  const b = client(folder, 'parallel', true)
  a.open('owner')
  a.shell('node gate.mjs ' + args('owner').join(' '))
  assert.deepEqual(a.edit('a.txt'), {})
  b.open('parallel')
  b.shell('node gate.mjs ' + args('parallel').join(' '))
  assert.ok(denied(b.edit('a.txt')))
  assert.ok(denied(b.shell('echo two > a.txt')))
  assert.ok(denied(b.shell('node gate.mjs ' + args('parallel').join(' ') + ' && echo two > a.txt')))
  assert.deepEqual(b.shell('cd "' + linked + '" && echo two > a.txt'), {})
  assert.ok(denied(b.shell('cd "' + linked + '"; echo two > a.txt')))
  assert.deepEqual(b.edit(path.join(linked, 'a.txt')), {})
  assert.ok(denied(a.edit(path.join(linked, 'a.txt'))))
  const input = { conversationId: 'owner', cwd: folder }
  const gem = (name, args) => translate({ ...input, hookEventName: 'PreToolUse', toolCall: { name, args } })
  translate({ ...input, hookEventName: 'PreInvocation', invocationNum: 0, lastUserInput: '/work gemini' })
  gem('run_command', { CommandLine: 'node gate.mjs ' + args('gemini').join(' ') })
  assert.equal(translate({ ...input, cwd: linked, hookEventName: 'PreToolUse', toolCall: { name: 'run_command', args: { Cwd: folder, CommandLine: 'echo bad > a.txt' } } }).decision, 'deny')
  assert.equal(gem('write_file', { Path: 'a.txt' }).decision, 'deny')
  assert.equal(gem('run_command', { CommandLine: 'echo three > a.txt' }).decision, 'deny')
  assert.equal(a.cli(...receipt('gemini')).status, 1)
  const env = { AGENT_OS_BETA_HOST: 'gemini', AGENT_OS_BETA_SESSION: 'owner' }
  assert.equal(cli(folder, env, ...receipt('gemini')).status, 0)
  assert.equal(runJson(folder, 'gemini').goal, 'gemini')
})

test('a live run cannot be taken over by reusing its name in another worktree', () => {
  const { folder, run } = repository()
  const linked = folder + '-parallel'
  run('worktree', 'add', '-q', '-b', 'parallel', linked)
  const first = client(folder, 'first')
  const second = client(linked, 'second', true)
  first.open('normalise')
  first.shell('node gate.mjs ' + args('shared').join(' '))
  const before = runJson(folder, 'shared')
  second.open('studio')
  assert.ok(denied(second.shell('node gate.mjs ' + args('shared').join(' '))))
  assert.ok(denied(second.shell('node gate.mjs resume --run shared')))
  assert.equal(second.cli('resume', '--run', 'shared').status, 1)
  assert.deepEqual(runJson(folder, 'shared'), before)
  first.shell('node gate.mjs begin --journey the-work-is-interrupted --stage pause-safely --run shared')
  assert.deepEqual(second.shell('node gate.mjs resume --run shared'), {})
  assert.equal(first.cli(...receipt('shared')).status, 1)
  assert.ok(denied(first.edit('a.txt')))
  assert.equal(second.cli(...receipt('shared')).status, 0)
})

for (const pause of [false, true]) test('two early prompts keep changes separate when the writer ' + (pause ? 'pauses' : 'stays active'), () => {
  // A commit in the opening second would count as work on the newly created tree.
  const { folder, run } = repository({ commitDate: new Date(Date.now() - 3600_000).toISOString() })
  const a = client(folder, 'early')
  const b = client(folder, 'late', true)
  a.open('normalise')
  b.open('studio')
  a.shell('node gate.mjs ' + args('early').join(' '))
  assert.deepEqual(a.edit('a.txt'), {})
  fs.writeFileSync(path.join(folder, 'a.txt'), 'changed')
  if (pause) assert.deepEqual(a.shell('node gate.mjs begin --journey the-work-is-interrupted --stage pause-safely --run early'), {})
  const linked = folder + '-late'
  assert.deepEqual(b.shell('git worktree add -b late "' + linked + '"'), {})
  run('worktree', 'add', '-q', '-b', 'late', linked)
  b.shell('node gate.mjs ' + args('late').join(' '))
  assert.deepEqual(b.stop(), {})
  assert.deepEqual(runJson(folder, 'late').changed ?? [], [])
})

test('real hook processes racing for one checkout admit one writer even without a Codex turn ID', async () => {
  const { folder } = repository()
  const hook = (host, body) => new Promise((resolve, reject) => {
    const env = { ...process.env }
    env.PLUGIN_ROOT = path.dirname(path.dirname(script))
    if (host === 'codex') env.CODEX_THREAD_ID = 'race'
    else env.CLAUDE_CODE_SESSION_ID = 'race'
    const flags = host === 'codex' ? ['--agent-os-beta'] : []
    const child = spawn(process.execPath, [script, 'hook', ...flags], { cwd: folder, env, windowsHide: true })
    let output = ''
    child.stdout.on('data', data => { output += data })
    child.on('error', reject)
    child.on('close', code => code === 0 && output ? resolve(JSON.parse(output)) : reject(new Error('hook exit ' + code)))
    child.stdin.end(JSON.stringify({ session_id: 'race', cwd: folder, ...body }))
  })
  const hosts = ['codex', 'claude']
  const all = fn => Promise.all(hosts.map(host => hook(host, fn(host))))
  const prompts = await all(host => ({ hook_event_name: 'UserPromptSubmit', prompt: '$work ' + host }))
  for (const prompt of prompts) assert.match(prompt.hookSpecificOutput.additionalContext, /A run is open/)
  const begins = await all(host => ({ hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: 'node gate.mjs ' + args(host).join(' ') } }))
  assert.deepEqual(begins, [{}, {}])
  const edits = await all(() => ({ hook_event_name: 'PreToolUse', tool_name: 'Edit', tool_input: { file_path: 'a.txt' } }))
  assert.equal(edits.filter(denied).length, 1)
  for (const host of hosts) assert.equal(runJson(folder, host).hookReceipt.host, host)
})

test('a later prompt cannot receive the earlier request or a legacy unowned command', () => {
  const { folder } = repository()
  const a = client(folder, 'renew', true)
  a.open('old goal')
  assert.equal(a.cli(...args('old')).status, 0)
  assert.equal(a.cli(...args('other')).status, 1)
  a.open('new goal')
  const legacy = path.join(process.env.AGENT_OS_BETA_STATE, 'pending-any-123.json')
  fs.writeFileSync(legacy, JSON.stringify({ verb: 'begin', run: 'legacy', stage: 'feature', journey: 'something-new', top: folder.split(path.sep).join('/'), at: new Date().toISOString() }))
  a.shell('git status')
  a.stop()
  for (const name of ['old', 'other', 'legacy']) assert.equal(fs.existsSync(path.join(folder, '.agent-os/evidence', name, 'run.json')), false)
  assert.equal(fs.existsSync(legacy), true)
})

test('a repeated shell invocation cannot reuse an earlier hook acknowledgement', () => {
  const { folder } = repository()
  const a = client(folder, 'repeat', true)
  a.open('repeat')
  assert.deepEqual(a.shell('node gate.mjs ' + args('repeat').join(' ')), {})
  assert.match(a.cli(...args('repeat')).stdout, /registered/)
  const first = JSON.parse(a.cli(...receipt('repeat')).stdout)
  assert.match(a.cli(...args('repeat')).stdout, /pending/)
  assert.equal(a.cli(...receipt('repeat')).status, 1)
  a.shell('git status')
  assert.notEqual(JSON.parse(a.cli(...receipt('repeat')).stdout).requestId, first.requestId)
})

test('a shared root permits setup and evidence while its code has a writer', () => {
  const { folder: raw, run } = repository()
  const folder = fs.realpathSync.native(raw)
  const owner = client(folder, 'writer', true)
  const other = client(folder, 'shard')
  owner.open('embed')
  owner.shell('node gate.mjs ' + args('embed').join(' '))
  assert.deepEqual(owner.edit('a.txt'), {})
  other.open('shard')
  const linked = folder + '-shard'
  const setup = [
    'cd "' + path.dirname(folder) + '" && git -C ' + path.basename(folder) + ' worktree list | head -40; ls',
    'git fetch -q origin && git branch -r | grep topic; gh pr list --state open',
    'git -C "' + folder + '" worktree add -b shard "' + linked + '" HEAD 2>&1 | tail -2',
  ]
  for (const command of setup) assert.deepEqual(other.shell(command), {}, command)
  run('worktree', 'add', '-q', '-b', 'shard', linked)
  assert.deepEqual(other.shell('export AGENT_OS_BETA_HOST=claude; node gate.mjs ' + args('shard').join(' ')), {})
  const work = client(linked, 'shard')
  const evidence = path.join(folder, '.agent-os', 'evidence', 'shard')
  assert.deepEqual(work.shell('mkdir -p "' + evidence + '/baseline" && ls "' + evidence + '"'), {})
  assert.deepEqual(work.shell('export CI=true; mkdir -p "' + evidence + '"; pnpm test > "' + evidence + '/baseline/test.log" 2>&1'), {})
  const target = path.relative(linked, folder) + '/a.txt'
  for (const op of ['&>', '&>>', '>|', '>&']) {
    assert.ok(denied(work.shell('echo wrong ' + op + ' "' + target + '"')), op)
    assert.deepEqual(work.shell('echo result ' + op + ' "' + evidence + '/test.log"'), {}, op)
  }
  assert.deepEqual(work.shell('node evidence-report.mjs "' + evidence + '" --check'), {})
  assert.deepEqual(work.edit('a.txt'), {})
  assert.deepEqual(owner.edit('a.txt'), {})
  assert.ok(denied(owner.shell('git worktree remove --force "' + linked + '"')))
  assert.ok(denied(work.edit(path.join(folder, 'a.txt'))))
  assert.ok(denied(work.shell('mkdir -p "' + evidence + '" && echo wrong > "' + folder + '/a.txt"')))
  assert.ok(denied(work.shell('echo wrong > "' + evidence + '/../../../a.txt"')))
  assert.ok(denied(other.shell('git worktree list | head; echo wrong > a.txt')))
  for (const command of [
    'cd "' + folder + '"; echo wrong > a.txt',
    'Set-Location -LiteralPath "' + folder + '"; Set-Content a.txt wrong',
    'git diff --output "' + folder + '/a.txt"',
    'rm "' + path.relative(linked, folder) + '/a.txt"',
    'node evidence-report.mjs embed',
    'Copy-Item -Destination "' + folder + '/a.txt" -Path ./a.txt',
    'git -c core.quotepath=false -C "' + folder + '" add a.txt',
  ]) assert.ok(denied(work.shell(command)), command)
  assert.equal(Object.keys(runJson(folder, 'shard').trees).some(t => path.resolve(t) === folder), false)
  assert.equal(work.stop().decision, 'block')
})

for (const linked of [false, true]) test('a reader does not reserve or inherit changes in the ' + (linked ? 'linked worktree' : 'root'), () => {
  const { folder: raw, run } = repository()
  const main = fs.realpathSync.native(raw)
  const folder = linked ? main + '-read' : main
  if (linked) run('worktree', 'add', '-q', '-b', 'read', folder)
  const reading = client(folder, 'read', true)
  reading.open('inspect')
  reading.shell('node gate.mjs ' + args('inspect').join(' '))
  assert.deepEqual(reading.shell('git worktree list | head; cat a.txt'), {})
  const writing = client(folder, 'write')
  writing.open('write')
  const foreign = path.relative(folder, path.join(main, '.agent-os/evidence/inspect/summary.md'))
  assert.ok(denied(writing.shell('rm ' + foreign)))
  assert.ok(denied(writing.edit(foreign)))
  assert.ok(denied(writing.shell('node evidence-report.mjs inspect')))
  writing.shell('node gate.mjs ' + args('write').join(' '))
  assert.deepEqual(writing.edit('a.txt'), {})
  fs.writeFileSync(path.join(folder, 'a.txt'), 'another task')
  assert.deepEqual(reading.stop(), {})
  const report = runJson(main, 'inspect')
  assert.deepEqual(report.changed ?? [], [])
  assert.deepEqual(report.trees, {})
  assert.ok(denied(reading.edit('a.txt')))
})

test('a write in the same shell call as begin still needs a report for its target worktree', () => {
  const { folder, run } = repository()
  const linked = folder + '-combo'
  run('worktree', 'add', '-q', '-b', 'combo', linked)
  const other = client(folder, 'combo')
  other.open('combo')
  assert.deepEqual(other.shell('cd "' + linked + '" && node gate.mjs ' + args('combo').join(' ') + ' && echo changed > a.txt'), {})
  fs.writeFileSync(path.join(linked, 'a.txt'), 'changed')
  assert.equal(other.stop().decision, 'block')
  assert.deepEqual(runJson(folder, 'combo').changed.map(t => fs.realpathSync.native(t)), [fs.realpathSync.native(linked)])
})
