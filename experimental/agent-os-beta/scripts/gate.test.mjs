// Run: node --test experimental/agent-os-beta/scripts/gate.test.mjs
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

process.env.AGENT_OS_BETA_STATE = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-state-'))
const { handle, parseBegin, editedPaths } = await import('./gate.mjs')

const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-cwd-'))
const denied = (output) => output.hookSpecificOutput?.permissionDecision === 'deny'
const reason = (output) => output.hookSpecificOutput?.permissionDecisionReason ?? ''
const prompt = (session, text, at = cwd) => handle({ hook_event_name: 'UserPromptSubmit', session_id: session, prompt: text, cwd: at })
const tool = (session, name, input, at = cwd) => handle({ hook_event_name: 'PreToolUse', session_id: session, tool_name: name, tool_input: input, cwd: at })
const tasks = (session) => tool(session, "TaskCreate", { subject: "playbooks/feature.md" })
const rawBegin = (session, rest, at = cwd) => tool(session, 'Bash', { command: `node "C:/x/scripts/gate.mjs" begin ${rest}` }, at)
const begin = (session, rest, at = cwd) => (tasks(session), rawBegin(session, rest, at))
const stop = (session, at = cwd) => handle({ hook_event_name: 'Stop', session_id: session, cwd: at })
const NEW = '--playbook feature --baseline "none:the behavior is new"'

function repository() {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-repo-'))
  const run = (...args) => execFileSync('git', ['-C', folder, '-c', 'user.name=t', '-c', 'user.email=t@example.test', ...args], { stdio: 'ignore' })
  fs.writeFileSync(path.join(folder, 'a.txt'), 'one\n')
  run('init', '-q')
  run('add', '-A')
  run('commit', '-q', '-m', 'first')
  return folder
}

test('a session that never used the command is never touched', () => {
  prompt('plain', 'fix the typo in the readme')
  assert.deepEqual(tool('plain', 'Edit', { file_path: 'src/a.ts' }), {})
})

test('an open run refuses edits and says how to begin', () => {
  const opened = prompt('s1', '/agent-os-beta:work add a flag')
  assert.match(opened.hookSpecificOutput.additionalContext, /begin --playbook/)
  const output = tool('s1', 'Edit', { file_path: 'src/a.ts' })
  assert.ok(denied(output))
  assert.match(reason(output), /has not begun/)
})

test('an open run still lets the agent save the baseline', () => {
  prompt('s2', '/agent-os-beta:work add a flag')
  assert.deepEqual(tool('s2', 'Write', { file_path: '.agent-os/evidence/flag/baseline/help.txt' }), {})
  assert.ok(denied(tool('s2', 'Write', { file_path: '.agent-os/evidence-not/x.txt' })))
})

test('begin with a missing playbook or baseline is refused', () => {
  prompt('s3', '/agent-os-beta:work add a flag')
  assert.ok(denied(begin('s3', '--baseline none:new behavior')))
  assert.ok(denied(begin('s3', '--playbook no-such-playbook --baseline none:new behavior')))
  assert.ok(denied(begin('s3', '--playbook feature')))
  assert.ok(denied(begin('s3', '--playbook feature --baseline none:')))
  assert.ok(denied(begin('s3', '--playbook feature --baseline .agent-os/evidence/flag/baseline')))
  assert.ok(denied(tool('s3', 'Edit', { file_path: 'src/a.ts' })))
})

test('begin with a playbook and a baseline opens edits', () => {
  prompt('s4', '/work add a flag')
  const folder = path.join(cwd, '.agent-os', 'evidence', 'flag', 'baseline')
  fs.mkdirSync(folder, { recursive: true })
  fs.writeFileSync(path.join(folder, 'help.txt'), 'usage\n')
  assert.deepEqual(begin('s4', '--playbook feature --baseline .agent-os/evidence/flag/baseline'), {})
  tasks('s4')
  assert.deepEqual(tool('s4', 'Edit', { file_path: 'src/a.ts' }), {})
})

test('begin accepts a stated reason for no baseline, and none when no playbook fits', () => {
  prompt('s5', '/agent-os-beta:work add a flag')
  assert.deepEqual(begin('s5', '--playbook none --baseline "none:the behavior is new"'), {})
  tasks('s5')
  assert.deepEqual(tool('s5', 'Write', { file_path: 'src/a.ts' }), {})
})

test('begin is refused once when the task list is unused', () => {
  prompt('t1', '/agent-os-beta:work add a flag')
  const first = rawBegin('t1', NEW)
  assert.ok(denied(first))
  assert.match(reason(first), /task list/)
  assert.ok(denied(tool('t1', 'Edit', { file_path: 'src/a.ts' })))
  assert.deepEqual(rawBegin('t1', NEW), {})
  assert.deepEqual(tool('t1', 'Edit', { file_path: 'src/a.ts' }), {})
})

test('a run that changed files cannot stop without a report, and is released after two refusals', () => {
  prompt('s7', '/agent-os-beta:work add a flag')
  assert.deepEqual(stop('s7'), {})
  begin('s7', NEW)
  tasks('s7')
  assert.deepEqual(stop('s7'), {})
  tool('s7', 'Edit', { file_path: 'src/a.ts' })
  assert.equal(stop('s7').decision, 'block')
  assert.equal(stop('s7').decision, 'block')
  const released = stop('s7')
  assert.equal(released.decision, undefined)
  assert.match(released.systemMessage, /ended without one/)
})

test('an edit inside the evidence folder does not count as a change', () => {
  prompt('s8', '/agent-os-beta:work add a flag')
  begin('s8', NEW)
  tool('s8', 'Write', { file_path: '.agent-os/evidence/flag/evidence.json' })
  assert.deepEqual(stop('s8'), {})
})

test('plans, policy files and files outside the project need a begun run and no report', () => {
  prompt('s9', '/agent-os-beta:work plan the initiative')
  assert.ok(denied(tool('s9', 'Write', { file_path: 'intents/2026-11-x/intent.md' })))
  begin('s9', '--playbook initiative --baseline "none:planning files only"')
  assert.deepEqual(tool('s9', 'Write', { file_path: 'intents/2026-11-x/intent.md' }), {})
  assert.deepEqual(tool('s9', 'Edit', { file_path: 'AGENTS.md' }), {})
  assert.deepEqual(tool('s9', 'Write', { file_path: path.join(os.tmpdir(), 'elsewhere', 'personal-mode.md') }), {})
  assert.deepEqual(stop('s9'), {})
})

test('a file changed by a shell command counts as a change at the stop', () => {
  const repo = repository()
  prompt('g1', '/agent-os-beta:work change a', repo)
  begin('g1', NEW, repo)
  assert.deepEqual(stop('g1', repo), {})
  fs.writeFileSync(path.join(repo, 'a.txt'), 'two\n')
  assert.equal(stop('g1', repo).decision, 'block')
})

test('files under the evidence folder and intents do not count as a change in the tree', () => {
  const repo = repository()
  prompt('g2', '/agent-os-beta:work plan', repo)
  begin('g2', NEW, repo)
  fs.mkdirSync(path.join(repo, '.agent-os', 'evidence', 'x'), { recursive: true })
  fs.writeFileSync(path.join(repo, '.agent-os', 'evidence', 'x', 'out.txt'), 'out\n')
  fs.mkdirSync(path.join(repo, 'intents', 'y'), { recursive: true })
  fs.writeFileSync(path.join(repo, 'intents', 'y', 'intent.md'), '# y\n')
  assert.deepEqual(stop('g2', repo), {})
})

test('a file changed by a shell command before begin is refused once at the next shell call', () => {
  const repo = repository()
  prompt('g3', '/agent-os-beta:work change a', repo)
  assert.deepEqual(tool('g3', 'Bash', { command: 'git status' }, repo), {})
  fs.writeFileSync(path.join(repo, 'new.txt'), 'new\n')
  const next = tool('g3', 'Bash', { command: 'git status' }, repo)
  assert.ok(denied(next))
  assert.match(reason(next), /before this run began/)
  assert.deepEqual(tool('g3', 'Bash', { command: 'git status' }, repo), {})
  assert.equal(stop('g3', repo).decision, 'block')
})

test('a Codex prompt and a Codex patch are read like the Claude ones', () => {
  const opened = prompt('c1', '$work add a flag')
  assert.match(opened.hookSpecificOutput.additionalContext, /begin --playbook/)
  const patch = '*** Begin Patch\n*** Update File: src/a.ts\n@@\n-a\n+b\n*** Add File: src/b.ts\n+c\n*** End Patch\n'
  assert.deepEqual(editedPaths({ command: ['apply_patch', patch] }), ['src/a.ts', 'src/b.ts'])
  assert.ok(denied(tool('c1', 'apply_patch', { input: patch })))
  const codexBegin = { hook_event_name: 'PreToolUse', session_id: 'c1', turn_id: 't', tool_name: 'Bash', tool_input: { command: 'node C:/x/scripts/gate.mjs begin --playbook feature --baseline none:new-behavior' }, cwd }
  assert.deepEqual(handle(codexBegin), {})
  assert.deepEqual(tool('c1', 'apply_patch', { input: patch }), {})
  assert.equal(stop('c1').decision, 'block')
})

test('other shell commands pass through', () => {
  prompt('s6', '/agent-os-beta:work add a flag')
  assert.deepEqual(tool('s6', 'Bash', { command: 'git status --short' }), {})
  assert.equal(parseBegin('git status'), null)
  assert.deepEqual(parseBegin(`node 'C:/p/gate.mjs' begin --playbook bug-fix --baseline 'a b/c.txt'`), { playbook: 'bug-fix', baseline: 'a b/c.txt' })
})

test('a begin command the hook could not read is picked up from the file the script leaves', () => {
  const repo = repository()
  const script = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'gate.mjs')
  prompt('p1', '$work change a', repo)
  assert.ok(denied(tool('p1', 'apply_patch', { input: '*** Begin Patch\n*** Update File: a.txt\n*** End Patch\n' }, repo)))
  assert.throws(() => execFileSync(process.execPath, [script, 'begin', '--playbook', 'no-such'], { cwd: repo, stdio: 'pipe' }))
  execFileSync(process.execPath, [script, 'begin', '--playbook', 'feature', '--baseline', 'none:the behavior is new'], { cwd: repo, stdio: 'pipe' })
  assert.deepEqual(tool('p1', 'apply_patch', { input: '*** Begin Patch\n*** Update File: a.txt\n*** End Patch\n' }, repo), {})
  assert.equal(fs.existsSync(path.join(repo, '.agent-os', 'evidence', '.begin.json')), false)
})
