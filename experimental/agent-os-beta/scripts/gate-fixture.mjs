// Run: node --test experimental/agent-os-beta/scripts/gate.test.mjs
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

for (const key of ['AGENT_OS_BETA_SESSION', 'AGENT_OS_BETA_HOST', 'CLAUDE_CODE_SESSION_ID', 'CODEX_THREAD_ID']) delete process.env[key]
process.env.AGENT_OS_BETA_STATE = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-state-'))
process.env.AGENT_OS_BETA_LOG = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gate-log-')), 'runs.jsonl')
const { handle, parseCommand, editedPaths, scanTranscript, runsSinceReview, unreviewed, untidied, closeRun } = await import('./gate.mjs')

const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-cwd-'))
const script = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'gate.mjs')
const denied = (output) => output.hookSpecificOutput?.permissionDecision === 'deny'
const reason = (output) => output.hookSpecificOutput?.permissionDecisionReason ?? ''
const codex = new Set()
const event = session => ({ session_id: session, ...(codex.has(session) ? { turn_id: 't' } : {}) })
const prompt = (session, text, at = cwd, host = 'claude') => {
  if (host === 'codex') codex.add(session)
  else codex.delete(session)
  return handle({ hook_event_name: 'UserPromptSubmit', ...event(session), prompt: text, cwd: at })
}
const tool = (session, name, input, at = cwd) => handle({ hook_event_name: 'PreToolUse', ...event(session), tool_name: name, tool_input: input, cwd: at })
const tasks = (session, name = 'TaskCreate') => tool(session, name, { subject: 'playbooks/feature.md' })
const gate = (session, rest, at = cwd) => tool(session, 'Bash', { command: `node "C:/x/scripts/gate.mjs" ${rest}` }, at)
const begin = (session, rest, at = cwd) => (tasks(session), gate(session, `begin ${rest}`, at))
const stop = (session, at = cwd, more = {}) => handle({ hook_event_name: 'Stop', ...event(session), cwd: at, ...more })
const FEATURE = (run) => `--journey something-new --stage feature --run ${run}`
const { build, check, candidate } = await import('./evidence-report.mjs')
const runJson = (at, run) => JSON.parse(fs.readFileSync(path.join(at, '.agent-os', 'evidence', run, 'run.json'), 'utf8'))
const logLines = () => (fs.existsSync(process.env.AGENT_OS_BETA_LOG) ? fs.readFileSync(process.env.AGENT_OS_BETA_LOG, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)) : [])

function cleanupReceipt(folder) {
  fs.writeFileSync(path.join(folder, 'cleanup.txt'), 'checks passed\n')
  return { none: 'No duplicated code', check: 'node --test', result: 'exit 0', text: 'cleanup.txt' }
}

function repository({ commitDate } = {}) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-repo-'))
  const run = (...args) => execFileSync('git', ['-C', folder, '-c', 'user.name=t', '-c', 'user.email=t@example.test', ...args], { stdio: 'ignore' })
  fs.writeFileSync(path.join(folder, 'a.txt'), 'one\n')
  run('init', '-q')
  run('add', '-A')
  if (commitDate) {
    execFileSync('git', ['-C', folder, '-c', 'user.name=t', '-c', 'user.email=t@example.test', 'commit', '-q', '-m', 'first'], {
      env: { ...process.env, GIT_COMMITTER_DATE: commitDate, GIT_AUTHOR_DATE: commitDate }, stdio: 'ignore',
    })
  } else run('commit', '-q', '-m', 'first')
  return { folder, run }
}

export { cwd, script, denied, reason, prompt, tool, tasks, gate, begin, stop, FEATURE, build, check, runJson, logLines, cleanupReceipt, repository, handle, parseCommand, editedPaths, scanTranscript, runsSinceReview, unreviewed, untidied, closeRun }

export function reviewReceipt(dir, result, mode = 'self') {
  const who = mode === 'self' ? {} : { reviewer: 'reader', scope: 'combined diff' }
  return { mode, ...who, status: 'APPROVED', decision: 'APPROVED', candidate: candidate(dir), result }
}
