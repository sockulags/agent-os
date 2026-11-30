// Run: node --test experimental/agent-os-beta/scripts/gate.test.mjs
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

process.env.AGENT_OS_BETA_STATE = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-state-'))
const { handle, parseBegin } = await import('./gate.mjs')

const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-cwd-'))
const denied = (output) => output.hookSpecificOutput?.permissionDecision === 'deny'
const prompt = (session, text) => handle({ hook_event_name: 'UserPromptSubmit', session_id: session, prompt: text, cwd })
const tool = (session, name, input) => handle({ hook_event_name: 'PreToolUse', session_id: session, tool_name: name, tool_input: input, cwd })
const begin = (session, rest) => tool(session, 'Bash', { command: `node "C:/x/scripts/gate.mjs" begin ${rest}` })

test('a session that never used the command is never touched', () => {
  prompt('plain', 'fix the typo in the readme')
  assert.deepEqual(tool('plain', 'Edit', { file_path: 'src/a.ts' }), {})
})

test('an open run refuses edits and says how to begin', () => {
  const opened = prompt('s1', '/agent-os-beta:work add a flag')
  assert.match(opened.hookSpecificOutput.additionalContext, /begin --playbook/)
  const output = tool('s1', 'Edit', { file_path: 'src/a.ts' })
  assert.ok(denied(output))
  assert.match(output.hookSpecificOutput.permissionDecisionReason, /has not begun/)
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
  assert.deepEqual(tool('s4', 'Edit', { file_path: 'src/a.ts' }), {})
})

test('begin accepts a stated reason for no baseline, and none for a planned playbook', () => {
  prompt('s5', '/agent-os-beta:work add a flag')
  assert.deepEqual(begin('s5', '--playbook none --baseline "none:the behavior is new"'), {})
  assert.deepEqual(tool('s5', 'Write', { file_path: 'src/a.ts' }), {})
})

test('a run that changed files cannot stop without a report, and is released after two refusals', () => {
  const stop = (session) => handle({ hook_event_name: 'Stop', session_id: session, cwd })
  prompt('s7', '/agent-os-beta:work add a flag')
  assert.deepEqual(stop('s7'), {})
  begin('s7', '--playbook feature --baseline "none:the behavior is new"')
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
  begin('s8', '--playbook feature --baseline "none:the behavior is new"')
  tool('s8', 'Write', { file_path: '.agent-os/evidence/flag/evidence.json' })
  assert.deepEqual(handle({ hook_event_name: 'Stop', session_id: 's8', cwd }), {})
})

test('planning files under intents need a begun run and no report', () => {
  prompt('s9', '/agent-os-beta:work plan the initiative')
  assert.ok(denied(tool('s9', 'Write', { file_path: 'intents/2026-11-x/intent.md' })))
  begin('s9', '--playbook initiative --baseline "none:planning files only"')
  assert.deepEqual(tool('s9', 'Write', { file_path: 'intents/2026-11-x/intent.md' }), {})
  assert.deepEqual(handle({ hook_event_name: 'Stop', session_id: 's9', cwd }), {})
})

test('other shell commands pass through', () => {
  prompt('s6', '/agent-os-beta:work add a flag')
  assert.deepEqual(tool('s6', 'Bash', { command: 'git status --short' }), {})
  assert.equal(parseBegin('git status'), null)
  assert.deepEqual(parseBegin(`node 'C:/p/gate.mjs' begin --playbook bug-fix --baseline 'a b/c.txt'`), { playbook: 'bug-fix', baseline: 'a b/c.txt' })
})
