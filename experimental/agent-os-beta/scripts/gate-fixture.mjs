// Run: node --test experimental/agent-os-beta/scripts/gate.test.mjs
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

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

export { cwd, script, denied, reason, prompt, tool, tasks, gate, begin, stop, FEATURE, build, check, runJson, logLines, cleanupReceipt, repository, handle, parseCommand, editedPaths, scanTranscript, runsSinceReview, unreviewed, untidied, closeRun }
