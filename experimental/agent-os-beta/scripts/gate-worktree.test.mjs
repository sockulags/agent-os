// Run: node --test experimental/agent-os-beta/scripts/gate-worktree.test.mjs
// What the first runs in a repository with many worktrees and several sessions got wrong.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

process.env.AGENT_OS_BETA_STATE = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-wt-state-'))
process.env.AGENT_OS_BETA_LOG = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gate-wt-log-')), 'runs.jsonl')
const { handle, scanTranscript, baselineMark } = await import('./gate.mjs')
const { build, check, resolveFolder } = await import('./evidence-report.mjs')
const { treeOf, treesNamed, strayEvidence, untouched, git } = await import('./run-folder.mjs')

const script = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'gate.mjs')
const denied = (output) => output.hookSpecificOutput?.permissionDecision === 'deny'
const reason = (output) => output.hookSpecificOutput?.permissionDecisionReason ?? ''
const prompt = (session, text, at) => handle({ hook_event_name: 'UserPromptSubmit', session_id: session, prompt: text, cwd: at })
const tool = (session, name, input, at) => handle({ hook_event_name: 'PreToolUse', session_id: session, tool_name: name, tool_input: input, cwd: at })
const shell = (session, command, at) => tool(session, 'Bash', { command }, at)
const begin = (session, rest, at) => (tool(session, 'TaskCreate', { subject: 'playbooks/feature.md' }, at), shell(session, `node "C:/x/scripts/gate.mjs" begin ${rest}`, at))
const stop = (session, at, more = {}) => handle({ hook_event_name: 'Stop', session_id: session, cwd: at, ...more })
const FEATURE = (run) => `--journey something-new --stage feature --run ${run}`
const runJson = (at, run) => JSON.parse(fs.readFileSync(path.join(at, '.agent-os', 'evidence', run, 'run.json'), 'utf8'))
const state = (session) => JSON.parse(fs.readFileSync(path.join(process.env.AGENT_OS_BETA_STATE, `${session}.json`), 'utf8'))
const slash = (file) => file.split(path.sep).join('/')

// The command as a shell runs it. `session` is the id the host gives the shell, or null for a host that gives none.
function cli(args, at, session) {
  const env = { ...process.env, AGENT_OS_BETA_SESSION: session ?? '' }
  if (!session) {
    delete env.AGENT_OS_BETA_SESSION
    delete env.CLAUDE_CODE_SESSION_ID
  }
  return execFileSync(process.execPath, [script, ...args], { cwd: at, env, stdio: 'pipe', encoding: 'utf8' })
}

function repository() {
  const folder = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'gate-wt-')))
  const run = (...args) => execFileSync('git', ['-C', folder, '-c', 'user.name=t', '-c', 'user.email=t@example.test', ...args], { stdio: 'ignore' })
  fs.writeFileSync(path.join(folder, 'a.txt'), 'one\n')
  fs.writeFileSync(path.join(folder, '.gitignore'), '.claude/\n')
  run('init', '-q')
  run('add', '-A')
  // The repository is older than every run in it. Git counts a commit in the same second as a run as the run's own.
  const hourAgo = new Date(Date.now() - 3600 * 1000).toISOString()
  execFileSync('git', ['-C', folder, '-c', 'user.name=t', '-c', 'user.email=t@example.test', 'commit', '-q', '-m', 'first'], { stdio: 'ignore', env: { ...process.env, GIT_COMMITTER_DATE: hourAgo, GIT_AUTHOR_DATE: hourAgo } })
  const linked = (name, at = `${folder}-${name}`) => {
    run('worktree', 'add', '-q', '-b', name, at)
    return at
  }
  return { folder, run, linked }
}

test('Codex applies a leading beta skill link and acknowledges the shell stage request', () => {
  const { folder } = repository()
  const session_id = 'codex-link-receipt'
  const turn_id = 'codex-turn'
  const cwd = folder
  const mention = '[$agent-os-beta:work](C:\\example\\.codex\\plugins\\cache\\agent-os-beta-local\\agent-os-beta\\0.0.1\\skills\\work\\SKILL.md)'
  const input = { session_id, turn_id, cwd }
  const prep = { ...input, hook_event_name: 'UserPromptSubmit' }
  assert.deepEqual(handle({ ...prep, prompt: 'Can you explain ' + mention }), {})
  assert.deepEqual(handle({ ...prep, prompt: '[$agent-os-beta:work](C:/example/skills/other/SKILL.md) Explain' }), {})
  assert.match(handle({ ...prep, prompt: mention + ' Change a file' }).hookSpecificOutput.additionalContext, /A run is open/)

  const run = 'codex-link'
  const args = ['begin', '--journey', 'something-new', '--stage', 'feature', '--run', run]
  const receipt = ['receipt', '--run', run, '--stage', 'feature']
  const shellEvent = { ...input, hook_event_name: 'PreToolUse', tool_name: 'exec_command' }
  assert.deepEqual(handle({ ...shellEvent, tool_input: { cmd: 'node gate.mjs ' + args.join(' ') } }), {})
  assert.match(cli(args, folder, null), /Hook acknowledgement is pending/)
  assert.throws(() => cli(receipt, folder, null), /No hook acknowledgement/)
  assert.deepEqual(handle({ ...shellEvent, tool_input: { cmd: 'node gate.mjs ' + receipt.join(' ') } }), {})
  const confirmed = JSON.parse(cli(receipt, folder, null))
  assert.equal(confirmed.run, run)
  assert.equal(confirmed.event, 'PreToolUse')
  assert.equal(confirmed.stage, 'feature')
  assert.equal(confirmed.at, runJson(folder, run).hookReceipt.at)
})

test('Claude acknowledges a stage even when its shell has no session ID', () => {
  const { folder } = repository()
  const session = 'claude-linkless-receipt'
  const run = 'claude-no-shell-id'
  prompt(session, '/agent-os-beta:work Change a file', folder)
  assert.deepEqual(begin(session, FEATURE(run), folder), {})

  const args = ['begin', '--journey', 'something-new', '--stage', 'feature', '--run', run]
  assert.match(cli(args, folder, null), /Hook acknowledgement is pending/)

  const receipt = ['receipt', '--run', run, '--stage', 'feature']
  assert.deepEqual(shell(session, 'node gate.mjs ' + receipt.join(' '), folder), {})
  const confirmed = JSON.parse(cli(receipt, folder, null))
  assert.equal(confirmed.event, 'PreToolUse')
  assert.equal(confirmed.stage, 'feature')
  assert.equal(confirmed.at, runJson(folder, run).hookReceipt.at)
})

test('an unattended shell start writes a request and cannot issue a hook receipt', () => {
  const { folder } = repository()
  const args = ['begin', '--journey', 'something-new', '--stage', 'feature', '--run', 'unattended']
  assert.match(cli(args, folder, null), /Stage requested\. Hook acknowledgement is pending/)
  assert.match(cli(['status'], folder, null), /no open run in this project/)
  assert.throws(() => cli(['receipt', '--run', 'unattended', '--stage', 'feature'], folder, null), /No hook acknowledgement/)
  assert.equal(fs.existsSync(path.join(folder, '.agent-os', 'evidence', 'unattended', 'run.json')), false)
})

function cleanupReceipt(folder) {
  fs.writeFileSync(path.join(folder, 'cleanup.txt'), 'checks passed\n')
  return { none: 'No duplicated code', check: 'node --test', result: 'exit 0', text: 'cleanup.txt' }
}

function evidence(folder, run) {
  const dir = path.join(folder, '.agent-os', 'evidence', run)
  fs.mkdirSync(dir, { recursive: true })
  // The runs here begin the feature stage, so they answer the principles its playbook names.
  const principles = ['separate-shared-state', 'model-the-domain', 'verifiable-units', 'experience-first', 'idempotent-operations'].map((principle) => ({ principle, none: 'the test changes one line' }))
  fs.writeFileSync(path.join(dir, 'evidence.json'), JSON.stringify({ title: 't', summary: 's', video: { none: 'no UI' }, claims: [{ claim: 'c', verdict: 'INCONCLUSIVE', missing: 'm' }], principles, deslop: cleanupReceipt(dir) }))
  return dir
}

test('a change in a worktree counts once the run has worked there, and another session\'s worktree never does', () => {
  const { folder, linked } = repository()
  const mine = linked('unit')
  const theirs = linked('other')
  prompt('w1', '/agent-os-beta:work change a', folder)
  begin('w1', FEATURE('own-trees'), folder)
  fs.writeFileSync(path.join(theirs, 'a.txt'), 'someone else\n')
  assert.deepEqual(stop('w1', folder), {})
  assert.deepEqual(shell('w1', `cd "${slash(mine)}" && echo two > a.txt`, folder), {})
  fs.writeFileSync(path.join(mine, 'a.txt'), 'two\n')
  const held = stop('w1', folder)
  assert.equal(held.decision, 'block')
  assert.match(held.reason, new RegExp(path.join(folder, '.agent-os', 'evidence', 'own-trees').replaceAll('\\', '\\\\')))
  assert.deepEqual(Object.keys(runJson(folder, 'own-trees').trees).sort(), [slash(folder), slash(mine)].sort())
  prompt('w2', '/agent-os-beta:work change a', folder)
  begin('w2', FEATURE('by-edit'), folder)
  tool('w2', 'Edit', { file_path: path.join(mine, 'b.txt') }, folder)
  assert.equal(stop('w2', folder).decision, 'block')
})

test('a worktree is found by any spelling of its path, and one inside the main checkout is not read as the main one', () => {
  const { folder, linked } = repository()
  const nested = linked('nested', path.join(folder, '.claude', 'worktrees', 'nested'))
  const trees = [folder, nested]
  assert.equal(treeOf(path.join(nested, 'src', 'a.ts'), trees), nested)
  assert.equal(treeOf(path.join(folder, 'src', 'a.ts'), trees), folder)
  assert.deepEqual(treesNamed(`cd "${slash(nested)}" && ls`, trees), [nested])
  assert.deepEqual(treesNamed(`cd ${nested} ; ls`, trees), [nested])
  assert.deepEqual(treesNamed(`ls ${slash(folder)}-other/a.txt`, trees), [])
  if (process.platform === 'win32') {
    const posix = `/${slash(nested)[0].toLowerCase()}${slash(nested).slice(2)}`
    assert.deepEqual(treesNamed(`cd ${posix} && git status`, trees), [nested])
  }
  prompt('n1', '/agent-os-beta:work change a', folder)
  begin('n1', FEATURE('nested'), folder)
  tool('n1', 'Write', { file_path: path.join(nested, 'b.txt') }, folder)
  assert.ok(state('n1').touched.includes(slash(nested)))
})

test('the run keeps one evidence folder: a write or a baseline in a linked worktree\'s own folder is refused with the right path', () => {
  const { folder, linked } = repository()
  const unit = linked('unit')
  const wanted = path.join(folder, '.agent-os', 'evidence', 'one-folder')
  prompt('e1', '/agent-os-beta:work pin the behaviour', unit)
  const wrote = tool('e1', 'Write', { file_path: '.agent-os/evidence/one-folder/baseline/pin.txt' }, unit)
  assert.ok(denied(wrote))
  assert.match(reason(wrote), /main checkout/)
  fs.mkdirSync(path.join(unit, '.agent-os', 'evidence', 'one-folder', 'baseline'), { recursive: true })
  fs.writeFileSync(path.join(unit, '.agent-os', 'evidence', 'one-folder', 'baseline', 'pin.txt'), 'pinned\n')
  const refused = begin('e1', '--journey cleaner-code --stage refactoring --run one-folder --baseline .agent-os/evidence/one-folder/baseline', unit)
  assert.ok(denied(refused))
  assert.ok(reason(refused).includes(path.join(wanted, 'baseline')))
  fs.mkdirSync(path.join(wanted, 'baseline'), { recursive: true })
  fs.writeFileSync(path.join(wanted, 'baseline', 'pin.txt'), 'pinned\n')
  fs.rmSync(path.join(unit, '.agent-os'), { recursive: true })
  assert.deepEqual(begin('e1', '--journey cleaner-code --stage refactoring --run one-folder --baseline .agent-os/evidence/one-folder/baseline', unit), {})
  assert.equal(runJson(folder, 'one-folder').stage, 'refactoring')
  assert.equal(strayEvidence(path.join(unit, '.agent-os', 'evidence', 'x'), [folder, unit]), unit)
  assert.equal(strayEvidence(path.join(folder, '.agent-os', 'evidence', 'x'), [folder, unit]), null)
})

test('the report script reads a run name or a worktree-relative path as the run\'s folder in the main checkout', () => {
  const { folder, linked } = repository()
  const unit = linked('unit')
  const dir = evidence(folder, 'named')
  assert.equal(resolveFolder('named', unit), dir)
  assert.equal(resolveFolder('.agent-os/evidence/named', unit), dir)
  assert.equal(resolveFolder(dir, unit), dir)
  evidence(unit, 'named')
  assert.throws(() => resolveFolder('.agent-os/evidence/named', unit), /main checkout/)
})

test('a baseline that changes after the stage began stops the next edit until the stage is begun again', () => {
  const { folder } = repository()
  const baseline = path.join(folder, '.agent-os', 'evidence', 'pin', 'baseline')
  fs.mkdirSync(baseline, { recursive: true })
  fs.writeFileSync(path.join(baseline, 'run.log'), 'suite started\n')
  prompt('b1', '/agent-os-beta:work clean up', folder)
  const args = '--journey cleaner-code --stage refactoring --run pin --baseline .agent-os/evidence/pin/baseline'
  assert.deepEqual(begin('b1', args, folder), {})
  assert.deepEqual(tool('b1', 'Edit', { file_path: 'a.txt' }, folder), {})
  const before = baselineMark(baseline)
  fs.appendFileSync(path.join(baseline, 'run.log'), 'suite finished: 12 passed\n')
  assert.notEqual(baselineMark(baseline), before)
  const held = tool('b1', 'Edit', { file_path: 'a.txt' }, folder)
  assert.ok(denied(held))
  assert.match(reason(held), /still being written/)
  assert.deepEqual(begin('b1', args, folder), {})
  assert.deepEqual(tool('b1', 'Edit', { file_path: 'a.txt' }, folder), {})
})

test('a gate command reaches only the session whose shell ran it, from whichever folder it ran in', () => {
  const { folder } = repository()
  const elsewhere = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-wt-plugin-'))
  prompt('one', '/agent-os-beta:work change a', folder)
  begin('one', FEATURE('first'), folder)
  prompt('two', '/agent-os-beta:work plan the work', folder)
  tool('two', 'TaskCreate', { subject: 'playbooks/multi-unit-plan.md' }, folder)
  assert.throws(() => cli(['begin', '--journey', 'the-work-is-large', '--stage', 'multi-unit-plan'], elsewhere, 'two'), /--run/)
  const said = cli(['begin', '--journey', 'the-work-is-large', '--stage', 'multi-unit-plan', '--run', 'second'], elsewhere, 'two')
  assert.ok(said.includes(path.join(folder, '.agent-os', 'evidence', 'second')))
  assert.equal(fs.existsSync(path.join(elsewhere, '.agent-os')), false)
  // The first session's hook runs next. The command is not its own, so it leaves it.
  assert.deepEqual(shell('one', 'ls', folder), {})
  assert.equal(runJson(folder, 'first').journey, 'something-new')
  assert.equal(state('one').run, 'first')
  assert.deepEqual(shell('two', 'ls', folder), {})
  assert.equal(runJson(folder, 'second').stage, 'multi-unit-plan')
  assert.equal(state('two').run, 'second')
})

test('a command the hook already carried out leaves no second copy, and the end command is held to the report from the shell as well', () => {
  const { folder } = repository()
  prompt('d1', '/agent-os-beta:work change a', folder)
  begin('d1', FEATURE('once'), folder)
  cli(['begin', '--journey', 'something-new', '--stage', 'feature', '--run', 'once'], folder, 'd1')
  assert.deepEqual(fs.readdirSync(process.env.AGENT_OS_BETA_STATE).filter((name) => name.startsWith('pending-') && name.includes('d1')), [])
  tool('d1', 'Edit', { file_path: 'a.txt' }, folder)
  assert.throws(() => cli(['end'], folder, 'd1'), /no current evidence report/)
})

test('a host that gives the shell no session id: the command is taken by the session whose shell call was running', () => {
  const { folder } = repository()
  const codex = (session, name, input) => handle({ hook_event_name: 'PreToolUse', session_id: session, turn_id: 't', tool_name: name, tool_input: input, cwd: folder })
  const patch = { input: '*** Begin Patch\n*** Update File: a.txt\n*** End Patch\n' }
  prompt('c1', '$work change a', folder)
  prompt('c2', '$work change b', folder)
  assert.ok(denied(codex('c1', 'apply_patch', patch)))
  assert.throws(() => cli(['begin', '--journey', 'no-such', '--stage', 'feature', '--run', 'x'], folder, null))
  codex('c2', 'shell', { command: ['ls'] })
  codex('c1', 'shell', { command: ['bash', '-lc', 'node "$G" begin ...'] })
  cli(['begin', '--journey', 'something-new', '--stage', 'feature', '--run', 'loose'], folder, null)
  // A begin with no run name could be anyone's. It is never taken.
  cli(['begin', '--journey', 'something-new', '--stage', 'prototype'], folder, null)
  assert.deepEqual(codex('c2', 'apply_patch', patch).hookSpecificOutput?.permissionDecision, 'deny')
  assert.deepEqual(codex('c1', 'apply_patch', patch), {})
  assert.equal(runJson(folder, 'loose').stage, 'feature')
  assert.equal(state('c1').run, 'loose')
  assert.equal(state('c2').run, undefined)
})

test('a report is stamped on the worktree the run changed, and says so when that worktree is removed', () => {
  const { folder, run, linked } = repository()
  const unit = linked('unit')
  const theirs = linked('other')
  prompt('r1', '/agent-os-beta:work change a', folder)
  begin('r1', FEATURE('stamped'), folder)
  shell('r1', `cd "${slash(unit)}" && echo two > a.txt`, folder)
  fs.writeFileSync(path.join(unit, 'a.txt'), 'two\n')
  assert.equal(stop('r1', folder).decision, 'block')
  const dir = evidence(folder, 'stamped')
  const built = build(dir)
  assert.equal(built.report, null)
  assert.equal(fs.existsSync(path.join(dir, 'report.html')), false)
  const summary = fs.readFileSync(built.summary, 'utf8')
  assert.match(summary, /Evidence built on unit at /)
  assert.equal(summary.includes(unit), false)
  assert.deepEqual(stop('r1', folder), {})
  // Another session changes its own worktree. The report is about the unit, so it stays current.
  fs.writeFileSync(path.join(theirs, 'other.txt'), 'not this run\n')
  assert.ok(check(dir))
  fs.writeFileSync(path.join(unit, 'a.txt'), 'three\n')
  assert.throws(() => check(dir), /older than the code/)
  build(dir)
  run('worktree', 'remove', '--force', unit)
  assert.throws(() => check(dir), /older than the code/)
  assert.match(fs.readFileSync(build(dir).summary, 'utf8'), /unit \(worktree removed\)/)
  assert.ok(check(dir))
})

test('the page is built only on request, and a build without it removes an older page', () => {
  const { folder } = repository()
  const dir = evidence(folder, 'page')
  assert.ok(fs.existsSync(build(dir, { html: true }).report))
  build(dir)
  assert.equal(fs.existsSync(path.join(dir, 'report.html')), false)
  assert.match(fs.readFileSync(path.join(dir, 'summary.md'), 'utf8'), /<!-- agent-os-evidence: /)
})

test('a folder built before the stamp moved to the summary is still read as current', () => {
  const { folder } = repository()
  const dir = evidence(folder, 'older')
  const stamp = build(dir).stamp.text
  fs.writeFileSync(path.join(dir, 'summary.md'), '## t\n')
  fs.writeFileSync(path.join(dir, 'report.html'), `<meta name="agent-os-evidence" content="${stamp}">`)
  assert.ok(check(dir))
})

test('a command in the background counts as work in progress until it reports, and for an hour at most', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gate-wt-bg-')), 'main.jsonl')
  const result = (id, text, at = new Date().toISOString()) => JSON.stringify({ timestamp: at, message: { content: [{ type: 'tool_result', tool_use_id: id, content: [{ type: 'text', text }] }] } })
  const note = (id, summary) => JSON.stringify({ message: { content: `<task-notification> <tool-use-id>${id}</tool-use-id> <status>completed</status> <summary>${summary}</summary> </task-notification>` } })
  fs.writeFileSync(file, [result('toolu_a', 'Command running in background with ID: b1. Output is being written to: x'), result('toolu_b', 'Command did not complete within its 600s timeout and was moved to the background (ID: b2).'), result('toolu_c', 'Async agent launched successfully.')].join('\n'))
  assert.equal(scanTranscript(file).working, 3)
  fs.appendFileSync(file, `\n${note('toolu_c', 'Agent "reader" is waiting on its own background work')}\n${note('toolu_a', 'Background command "pnpm test" completed')}`)
  assert.equal(scanTranscript(file).working, 2)
  fs.appendFileSync(file, `\n${note('toolu_c', 'Agent "reader" finished')}\n${note('toolu_b', 'Background command finished')}`)
  assert.equal(scanTranscript(file).working, 0)
  fs.writeFileSync(file, result('toolu_d', 'Command running in background with ID: b3.', new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()))
  assert.equal(scanTranscript(file).working, 0)
})

test('a file read after a move into its folder, or through a path held in a variable, counts as opened', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gate-wt-open-')), 'main.jsonl')
  const use = (command) => JSON.stringify({ message: { content: [{ type: 'tool_use', name: 'Bash', input: { command } }] } })
  fs.writeFileSync(file, [use('cd /c/p/agent-os-beta/skills/work/tools; cat deslop.md no-comments.md notes.md'), use('cat $S/playbooks/evidence-and-pr.md'), use('cd docs/tools && cat other.md')].join('\n'))
  assert.deepEqual(scanTranscript(file).opened, ['playbooks/evidence-and-pr.md', 'tools/deslop.md', 'tools/no-comments.md'])
})

test('the beta\'s command inside a message starts nothing, and the session is told so', () => {
  const { folder } = repository()
  const told = prompt('m1', 'Background from another session.\nTask:\n/agent-os-beta:work Fix the failing tests', folder)
  assert.match(told.hookSpecificOutput.additionalContext, /did not start/)
  assert.deepEqual(tool('m1', 'Edit', { file_path: 'a.txt' }, folder), {})
  assert.deepEqual(prompt('m2', 'See docs/agent-os-beta:work for more', folder), {})
})

test('a plan is a plan, not code, also once it is committed', () => {
  const { folder, run } = repository()
  const since = Date.now() - 1000
  prompt('k1', '/agent-os-beta:work plan it', folder)
  begin('k1', '--journey the-work-is-large --stage multi-unit-plan --run planned', folder)
  assert.deepEqual(tool('k1', 'Write', { file_path: '.agent-os/work/planned/plan.md' }, folder), {})
  fs.mkdirSync(path.join(folder, '.agent-os', 'work', 'planned'), { recursive: true })
  fs.writeFileSync(path.join(folder, '.agent-os', 'work', 'planned', 'plan.md'), '# plan\n')
  assert.deepEqual(stop('k1', folder), {})
  fs.mkdirSync(path.join(folder, 'intents'))
  fs.writeFileSync(path.join(folder, 'intents', 'plan.md'), '# plan\n')
  run('add', 'intents', '.agent-os/work')
  run('commit', '-q', '-m', 'plan')
  assert.deepEqual(stop('k1', folder), {})
  assert.equal(untouched(folder, since), true)
  fs.writeFileSync(path.join(folder, 'a.txt'), 'two\n')
  run('commit', '-q', '-am', 'code')
  assert.equal(untouched(folder, since), false)
  assert.equal(stop('k1', folder).decision, 'block')
})

test('while units are delivered the run log is asked for when a commit has landed, not at each edit', () => {
  const { folder, run } = repository()
  const log = path.join(folder, '.agent-os', 'evidence', 'log', 'run-log.md')
  prompt('l1', '/agent-os-beta:work deliver the plan', folder)
  begin('l1', '--journey the-work-is-large --stage deliver-units --run log', folder)
  fs.writeFileSync(log, '| U1 | started |\n')
  tool('l1', 'Edit', { file_path: 'a.txt' }, folder)
  fs.writeFileSync(path.join(folder, 'a.txt'), 'two\n')
  assert.deepEqual(stop('l1', folder), {})
  fs.utimesSync(log, new Date(Date.now() - 60000), new Date(Date.now() - 60000))
  run('commit', '-q', '-am', 'unit one')
  const held = stop('l1', folder)
  assert.equal(held.decision, 'block')
  assert.ok(held.reason.includes(log))
  fs.writeFileSync(log, '| U1 | done |\n')
  fs.utimesSync(log, new Date(Date.now() + 5000), new Date(Date.now() + 5000))
  assert.deepEqual(stop('l1', folder), {})
})

test('a commit in the same second as the run opened is the run\'s, since git keeps whole seconds, and so is a merge of older work', () => {
  const { folder, run } = repository()
  const second = Number(git(folder, ['log', '-1', '--format=%ct']).trim()) * 1000
  assert.equal(untouched(folder, second + 999), false)
  assert.equal(untouched(folder, second + 1000), true)
  const since = Date.now() - 1000
  run('checkout', '-q', '-b', 'older')
  fs.writeFileSync(path.join(folder, 'b.txt'), 'older\n')
  run('add', 'b.txt')
  execFileSync('git', ['-C', folder, '-c', 'user.name=t', '-c', 'user.email=t@example.test', 'commit', '-q', '-m', 'older'], { stdio: 'ignore', env: { ...process.env, GIT_COMMITTER_DATE: new Date(second).toISOString(), GIT_AUTHOR_DATE: new Date(second).toISOString() } })
  run('checkout', '-q', '-')
  run('merge', '-q', '--no-ff', '-m', 'merge', 'older')
  assert.equal(untouched(folder, since), false)
})

test('a worktree the run makes is the run\'s, also by a relative path or with its first change in the same line', () => {
  const { folder, run } = repository()
  const made = `${folder}-made`
  const commit = (at) => execFileSync('git', ['-C', at, '-c', 'user.name=t', '-c', 'user.email=t@example.test', 'commit', '-q', '-am', 'unit'], { stdio: 'ignore' })
  prompt('m1', '/agent-os-beta:work deliver a unit', folder)
  begin('m1', FEATURE('made'), folder)
  assert.deepEqual(shell('m1', `git worktree add -q -b made ../${path.basename(made)} && cd ../${path.basename(made)} && echo two > a.txt && git commit -qam unit`, folder), {})
  run('worktree', 'add', '-q', '-b', 'made', made)
  fs.writeFileSync(path.join(made, 'a.txt'), 'two\n')
  commit(made)
  assert.equal(stop('m1', folder).decision, 'block')
  assert.ok(runJson(folder, 'made').changed.includes(slash(made)))
  // A worktree made and left as it was, such as one a reviewer reads in, is no change.
  prompt('m2', '/agent-os-beta:work review it', folder)
  begin('m2', FEATURE('made-clean'), folder)
  shell('m2', `git -C "${slash(folder)}" worktree add -q --detach ../${path.basename(folder)}-review`, os.tmpdir())
  run('worktree', 'add', '-q', '--detach', `${folder}-review`)
  assert.deepEqual(stop('m2', folder), {})
  // A builder's call arrives with its folder in a worktree no shell line of the coordinator named.
  prompt('m3', '/agent-os-beta:work build it', folder)
  begin('m3', FEATURE('made-by-builder'), folder)
  const built = `${folder}-built`
  run('worktree', 'add', '-q', '-b', 'built', built)
  assert.deepEqual(shell('m3', 'echo three > a.txt && git commit -qam unit', built), {})
  fs.writeFileSync(path.join(built, 'a.txt'), 'three\n')
  commit(built)
  assert.equal(stop('m3', folder).decision, 'block')
})

test('a baseline stops holding edits when a stage with none begins, and a test file named as the baseline is never held', () => {
  const { folder } = repository()
  const baseline = path.join(folder, '.agent-os', 'evidence', 'leave', 'baseline')
  fs.mkdirSync(baseline, { recursive: true })
  fs.writeFileSync(path.join(baseline, 'pin.txt'), 'pinned\n')
  prompt('x1', '/agent-os-beta:work clean up', folder)
  begin('x1', '--journey cleaner-code --stage refactoring --run leave --baseline .agent-os/evidence/leave/baseline', folder)
  shell('x1', 'node "C:/x/scripts/gate.mjs" begin --journey none --stage none', folder)
  fs.appendFileSync(path.join(baseline, 'pin.txt'), 'more\n')
  assert.deepEqual(tool('x1', 'Edit', { file_path: 'a.txt' }, folder), {})
  prompt('x2', '/agent-os-beta:work fix the bug', folder)
  fs.writeFileSync(path.join(folder, 'repro.test.js'), 'fails\n')
  begin('x2', '--journey it-is-broken --stage bug-fix --run repro --baseline repro.test.js', folder)
  fs.writeFileSync(path.join(folder, 'repro.test.js'), 'fails differently\n')
  assert.deepEqual(tool('x2', 'Edit', { file_path: 'a.txt' }, folder), {})
})

test('a command from a shell whose session has no run is left for that session and taken by no other', () => {
  const { folder } = repository()
  const codex = (session, name, input) => handle({ hook_event_name: 'PreToolUse', session_id: session, turn_id: 't', tool_name: name, tool_input: input, cwd: folder })
  prompt('y1', '$work change a', folder)
  codex('y1', 'shell', { command: ['ls'] })
  cli(['begin', '--journey', 'something-new', '--stage', 'feature', '--run', 'stolen'], folder, 'nobody')
  codex('y1', 'shell', { command: ['ls'] })
  assert.equal(state('y1').run, undefined)
  assert.equal(fs.existsSync(path.join(folder, '.agent-os', 'evidence', 'stolen')), false)
})

test('a second stage begun in a way the hook cannot read is carried out, not taken for the first', () => {
  const { folder } = repository()
  prompt('z1', '/agent-os-beta:work find it', folder)
  begin('z1', '--journey it-is-broken --stage runtime-forensics --run stages', folder)
  cli(['begin', '--journey', 'it-is-broken', '--stage', 'trace-forensics'], folder, 'z1')
  shell('z1', 'ls', folder)
  assert.equal(runJson(folder, 'stages').stage, 'trace-forensics')
})

test('a session that began under the older hook is still held to every worktree it stamped', async () => {
  const { folder, linked } = repository()
  const other = linked('other')
  prompt('o1', '/agent-os-beta:work change a', folder)
  begin('o1', FEATURE('older'), folder)
  const file = path.join(process.env.AGENT_OS_BETA_STATE, 'o1.json')
  const { home: _home, touched: _touched, trees: _trees, known: _known, heads: _heads, ...old } = JSON.parse(fs.readFileSync(file, 'utf8'))
  const { treeStamp } = await import('./run-folder.mjs')
  fs.writeFileSync(file, JSON.stringify({ ...old, stamps: { [slash(folder)]: treeStamp(folder), [slash(other)]: treeStamp(other) } }))
  fs.writeFileSync(path.join(other, 'a.txt'), 'two\n')
  shell('o1', 'ls', folder)
  assert.equal(stop('o1', folder).decision, 'block')
})

test('a worktree another session makes while the run adds its own is not the run\'s, and a clean one on an older commit is no change', () => {
  const { folder, run } = repository()
  const commit = (at) => execFileSync('git', ['-C', at, '-c', 'user.name=t', '-c', 'user.email=t@example.test', 'commit', '-q', '-am', 'theirs'], { stdio: 'ignore' })
  run('branch', 'side')
  prompt('q1', '/agent-os-beta:work read the side branch', folder)
  begin('q1', FEATURE('reads'), folder)
  shell('q1', `git worktree add -q "${slash(folder)}-side" side`, folder)
  run('worktree', 'add', '-q', `${folder}-side`, 'side')
  const theirs = `${folder}-theirs`
  run('worktree', 'add', '-q', '-b', 'theirs', theirs)
  fs.writeFileSync(path.join(theirs, 'a.txt'), 'theirs\n')
  commit(theirs)
  assert.deepEqual(stop('q1', folder), {})
  assert.deepEqual(state('q1').touched.sort(), [slash(folder), `${slash(folder)}-side`].sort())
})

test('evidence in a linked worktree is named only when it is this run\'s, not another run\'s', () => {
  const { folder, linked } = repository()
  const unit = linked('stray')
  prompt('st1', '/agent-os-beta:work change a', folder)
  begin('st1', FEATURE('mine'), folder)
  shell('st1', `cd "${slash(unit)}" && echo two > a.txt`, folder)
  fs.writeFileSync(path.join(unit, 'a.txt'), 'two\n')
  fs.mkdirSync(path.join(unit, '.agent-os', 'evidence', 'other-run'), { recursive: true })
  fs.writeFileSync(path.join(unit, '.agent-os', 'evidence', 'other-run', 'note.txt'), 'theirs\n')
  const other = stop('st1', folder)
  assert.equal(other.decision, 'block')
  assert.doesNotMatch(other.reason, /also saved/)
  fs.mkdirSync(path.join(unit, '.agent-os', 'evidence', 'mine'), { recursive: true })
  fs.writeFileSync(path.join(unit, '.agent-os', 'evidence', 'mine', 'note.txt'), 'mine\n')
  const own = stop('st1', folder)
  assert.equal(own.decision, 'block')
  assert.ok(own.reason.includes(`also saved in ${path.join(unit, '.agent-os', 'evidence', 'mine')}`))
})

test('a message inside a begun run is reminded to record a correction in the policy, and one outside a run is not', () => {
  const { folder } = repository()
  const lesson = (output) => output.hookSpecificOutput?.additionalContext ?? ''
  assert.deepEqual(prompt('ls1', 'just a question', folder), {})
  prompt('ls1', '/agent-os-beta:work change a', folder)
  assert.deepEqual(prompt('ls1', 'before the stage began', folder), {})
  begin('ls1', FEATURE('lessons'), folder)
  assert.match(lesson(prompt('ls1', 'no, the built-in providers are going away', folder)), /tools\/record-lesson\.md/)
  assert.deepEqual(prompt('ls2', 'another session', folder), {})
  fs.writeFileSync(path.join(folder, 'a.txt'), 'two\n')
  tool('ls1', 'Edit', { file_path: path.join(folder, 'a.txt') }, folder)
  build(evidence(folder, 'lessons'))
  assert.deepEqual(stop('ls1', folder), {})
  assert.equal(runJson(folder, 'lessons').open, false)
  assert.match(lesson(prompt('ls1', 'no, the button is wrong', folder)), /tools\/record-lesson\.md/)
  assert.deepEqual(shell('ls1', 'node "C:/x/scripts/gate.mjs" end', folder), {})
  assert.deepEqual(stop('ls1', folder), {})
  assert.deepEqual(prompt('ls1', 'thanks, now something else', folder), {})
})
