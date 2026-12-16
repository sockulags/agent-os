// Run: node --test experimental/agent-os-beta/scripts/evidence-report.test.mjs
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { EvidenceError, build, check, missingPrincipleLinks } from './evidence-report.mjs'

// A 1x1 PNG.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')

function repo() {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'evidence-'))
  const git = (...args) => execFileSync('git', args, { cwd: top, stdio: 'ignore' })
  git('init', '-q')
  git('config', 'user.email', 'test@example.invalid')
  git('config', 'user.name', 'test')
  fs.writeFileSync(path.join(top, 'app.js'), 'export const value = 1\n')
  git('add', '.')
  git('commit', '-q', '-m', 'base')
  const folder = path.join(top, '.agent-os', 'evidence', 'case')
  fs.mkdirSync(path.join(folder, 'treatment'), { recursive: true })
  fs.writeFileSync(path.join(folder, 'treatment', 'after.png'), PNG)
  fs.writeFileSync(path.join(folder, 'treatment', 'after.txt'), 'exit 0\n')
  return { top, folder, git }
}

const claim = (extra = {}) => ({
  claim: 'The value is shown',
  verdict: 'VERIFIED',
  check: 'node app.js',
  baseline: { none: 'the behavior is new' },
  treatment: { image: 'treatment/after.png' },
  ...extra,
})

function write(folder, evidence) {
  fs.writeFileSync(path.join(folder, 'evidence.json'), JSON.stringify({ title: 'Case', summary: 'It changed.', video: { none: 'The change has no UI.' }, ...evidence }))
}

test('builds a report that needs no network and ignores itself in git', () => {
  const { folder } = repo()
  write(folder, { claims: [claim()] })
  const result = build(folder, { html: true })
  const html = fs.readFileSync(result.report, 'utf8')
  assert.match(html, /data:image\/png;base64,/)
  assert.doesNotMatch(html, /(src|href)="https?:/)
  assert.doesNotMatch(html, /<script/i)
  assert.equal(fs.readFileSync(path.join(folder, '.gitignore'), 'utf8'), '*\n')
  assert.match(fs.readFileSync(result.summary, 'utf8'), /\| The value is shown \| VERIFIED \|/)
})

test('a registered code report needs a deslop receipt and shows both receipts', () => {
  const { folder } = repo()
  const run = { hookReceipt: { event: 'PreToolUse', stage: 'feature', at: new Date(Date.now() - 1000).toISOString() } }
  fs.writeFileSync(path.join(folder, 'run.json'), JSON.stringify(run))
  write(folder, { claims: [claim()] })
  assert.throws(() => build(folder), /needs a deslop receipt/)

  const deslop = {
    removed: ['Removed the duplicate validation after the parser.'],
    check: 'node --test',
    result: 'exit 0',
    text: 'treatment/after.txt',
  }
  write(folder, { claims: [claim()], deslop: { ...deslop, result: '' } })
  assert.throws(() => build(folder), /deslop\."result" is required/)
  write(folder, { claims: [claim()], deslop: { ...deslop, text: 'treatment/missing.txt' } })
  assert.throws(() => build(folder), /deslop: .* does not exist/)

  write(folder, { claims: [claim()], deslop })
  const result = build(folder, { html: true })
  for (const file of [result.summary, result.report]) {
    const report = fs.readFileSync(file, 'utf8')
    assert.match(report, /Hook registration recorded by PreToolUse for feature/)
    assert.match(report, /Removed the duplicate validation/)
    assert.match(report, /node --test.*exit 0.*treatment\/after.txt/)
  }
  assert.equal(check(folder), result.stamp.text)
  const future = new Date(Date.now() + 5000)
  const runFile = path.join(folder, 'run.json')
  fs.writeFileSync(runFile, JSON.stringify({ hookReceipt: { ...run.hookReceipt, stage: 'evidence-and-pr', at: future.toISOString() } }))
  assert.throws(() => check(folder), /hook receipt changed/)
  fs.writeFileSync(runFile, JSON.stringify(run))
  fs.utimesSync(path.join(folder, deslop.text), future, future)
  assert.throws(() => check(folder), /deslop output changed/)
})

test('a manual report can record the cleanup and leave hook registration unverified', () => {
  const { folder } = repo()
  write(folder, { claims: [claim()], deslop: { none: 'No duplicated code', check: 'node --test', result: 'exit 0', text: 'treatment/after.txt' } })
  const summary = fs.readFileSync(build(folder).summary, 'utf8')
  assert.match(summary, /Hook registration unverified/)
  assert.match(summary, /Deslop left the diff as it was.*No duplicated code/)
})

test('refuses VERIFIED without a treatment artifact', () => {
  const { folder } = repo()
  write(folder, { claims: [claim({ treatment: { note: 'looked fine' } })] })
  assert.throws(() => build(folder), EvidenceError)
})

test('refuses an artifact that is missing, empty, or outside the folder', () => {
  const { folder, top } = repo()
  write(folder, { claims: [claim({ treatment: { image: 'treatment/missing.png' } })] })
  assert.throws(() => build(folder), /does not exist/)
  fs.writeFileSync(path.join(folder, 'treatment', 'empty.txt'), '')
  write(folder, { claims: [claim({ treatment: { text: 'treatment/empty.txt' } })] })
  assert.throws(() => build(folder), /is empty/)
  write(folder, { claims: [claim({ treatment: { text: path.join(top, 'app.js') } })] })
  assert.throws(() => build(folder), /outside the evidence folder/)
})

test('a claim with only a result shows one column and no before side', () => {
  const { folder } = repo()
  write(folder, { claims: [claim({ baseline: undefined })] })
  const html = fs.readFileSync(build(folder, { html: true }).report, 'utf8')
  assert.match(html, /<div class="sides one"><div class="side"><h4>Result<\/h4><img /)
  assert.doesNotMatch(html, /<h4>Before<\/h4>/)
  assert.doesNotMatch(html, /Nothing captured/)
  write(folder, { claims: [claim({ baseline: { image: 'treatment/after.png' } })] })
  assert.match(fs.readFileSync(build(folder, { html: true }).report, 'utf8'), /<h4>Before<\/h4>/)
})

test('refuses INCONCLUSIVE that does not say what is missing', () => {
  const { folder } = repo()
  fs.rmSync(path.join(folder, 'treatment'), { recursive: true })
  write(folder, { claims: [{ claim: 'Screen readers announce it', verdict: 'INCONCLUSIVE' }] })
  assert.throws(() => build(folder), /needs "missing"/)
  write(folder, { claims: [{ claim: 'Screen readers announce it', verdict: 'INCONCLUSIVE', missing: 'a screen reader' }] })
  assert.equal(build(folder).claims, 1)
})

test('shows the video above the claims by relative path, with its captions as a track', () => {
  const { folder } = repo()
  fs.mkdirSync(path.join(folder, 'video run'))
  fs.writeFileSync(path.join(folder, 'video run', 'run.webm'), 'not a real video')
  fs.writeFileSync(path.join(folder, 'video run', 'run.vtt'), 'WEBVTT\n\n00:00:00.000 --> 00:00:02.500\nThe value is shown\n')
  write(folder, { video: { file: 'video run/run.webm', captions: 'video run/run.vtt', title: 'The form' }, claims: [claim()] })
  const result = build(folder, { html: true })
  const html = fs.readFileSync(result.report, 'utf8')
  // The captions sit inside the page, since a browser refuses a subtitle file beside a report opened from disk.
  assert.match(html, /<source src="video%20run\/run\.webm" type="video\/webm"><track kind="subtitles" [^>]*src="data:text\/vtt;base64,[A-Za-z0-9+/=]+">/)
  assert.match(html, /<ol class="cues"><li><code>00:00<\/code> The value is shown<\/li><\/ol>/)
  assert.ok(html.indexOf('<video') < html.indexOf('<h2>Claims</h2>'))
  assert.doesNotMatch(html, /data:video/)
  assert.match(fs.readFileSync(result.summary, 'utf8'), /^Video: video run\/run\.webm$/m)
  write(folder, { video: { file: 'video run/run.webm' }, claims: [claim()] })
  assert.doesNotMatch(fs.readFileSync(build(folder, { html: true }).report, 'utf8'), /<track/)
})

test('puts what the recording checked and did outside the picture into the summary', () => {
  const { folder } = repo()
  fs.mkdirSync(path.join(folder, 'video'))
  fs.writeFileSync(path.join(folder, 'video', 'run.mp4'), 'not a real video')
  const facts = (report) => {
    fs.writeFileSync(path.join(folder, 'video', 'run.json'), JSON.stringify(report))
    write(folder, { video: { file: 'video/run.mp4' }, claims: [claim()] })
    return fs.readFileSync(build(folder).summary, 'utf8')
  }
  const own = facts({
    checks: [{ passed: true }, { passed: true }],
    setup: { module: 'login.mjs', actions: ['goto: /login'] },
    hidden: ['nextjs-portal'],
    evals: [{ step: 1, code: 'localStorage.clear()' }],
    server: { url: 'http://localhost:3000', started: true, cwd: 'C:/work/app-worktrees/fix' },
  })
  assert.match(own, /^Video: video\/run\.mp4\n- Checks in the video: 2 passed\.$/m)
  assert.match(own, /^- Done before the recording, outside the picture: the module login\.mjs and 1 action\.$/m)
  assert.match(own, /^- Hidden in the video: nextjs-portal\.$/m)
  assert.match(own, /^- Page scripts the video does not show: 1\.$/m)
  assert.match(own, /^- The recorded app was started by the recording, in C:\/work\/app-worktrees\/fix\.$/m)
  const noServer = facts({ checks: [], setup: { module: 'C:/Users/someone/project/.agent-os/verify/login.mjs', actions: [] } })
  assert.match(noServer, /^- The recording did not start the app\. Nothing in the video shows which checkout it ran\.$/m)
  assert.match(noServer, /^- Done before the recording, outside the picture: the module login\.mjs\.$/m)
  assert.doesNotMatch(noServer, /someone/)
  assert.throws(() => facts({ checks: [], server: { url: 'http://localhost:3000', started: false } }), /used an app that already answered/)
  // A file beside the video that is not the recorder's report adds nothing.
  fs.writeFileSync(path.join(folder, 'video', 'run.json'), 'not json')
  write(folder, { video: { file: 'video/run.mp4' }, claims: [claim()] })
  assert.doesNotMatch(fs.readFileSync(build(folder).summary, 'utf8'), /Checks in the video/)
})

test('refuses a video or captions that are missing, outside the folder, or not WebVTT', () => {
  const { folder, top } = repo()
  write(folder, { video: { file: 'run.webm' }, claims: [claim()] })
  assert.throws(() => build(folder), /video: "run\.webm" does not exist/)
  write(folder, { video: { file: path.join(top, 'app.js') }, claims: [claim()] })
  assert.throws(() => build(folder), /outside the evidence folder/)
  fs.writeFileSync(path.join(folder, 'run.webm'), 'bytes')
  write(folder, { video: { file: 'run.webm', captions: 'evidence.json' }, claims: [claim()] })
  assert.throws(() => build(folder), /not a \.vtt file/)
})

test('needs a recording or a reason why none was made', () => {
  const { folder } = repo()
  write(folder, { video: undefined, claims: [claim()] })
  assert.throws(() => build(folder), /has no "video"/)
  write(folder, { video: { none: ' ' }, claims: [claim()] })
  assert.throws(() => build(folder), /why no recording was made/)
  write(folder, { video: { none: 'Only the hook changed.' }, claims: [claim()] })
  const result = build(folder, { html: true })
  assert.match(fs.readFileSync(result.summary, 'utf8'), /^No video: Only the hook changed\.$/m)
  assert.match(fs.readFileSync(result.report, 'utf8'), /<h2>No video<\/h2><p class="note">Only the hook changed\.<\/p>/)
})

test('lists what run.json says the run opened and started, and builds without it', () => {
  const { folder } = repo()
  write(folder, { claims: [claim()] })
  assert.doesNotMatch(fs.readFileSync(build(folder, { html: true }).report, 'utf8'), /What the run opened/)
  fs.writeFileSync(path.join(folder, 'run.json'), '{ not json')
  assert.doesNotMatch(fs.readFileSync(build(folder, { html: true }).report, 'utf8'), /What the run opened/)
  fs.writeFileSync(
    path.join(folder, 'run.json'),
    JSON.stringify({
      journey: 'something new',
      stage: 'feature',
      stages: ['investigation', 'feature'],
      baseline: null,
      opened: ['playbooks/feature.md', 'tools/how.md', 'principles/data-shape-first.md', 'tools/how.md'],
      subagents: [{ role: 'builder', model: 'opus' }, { role: 'reviewer', model: 'opus' }, { role: 'builder', model: 'opus' }, { role: '<b>x</b>' }],
    }),
  )
  const html = fs.readFileSync(build(folder, { html: true }).report, 'utf8')
  assert.ok(html.indexOf('<h2>Claims</h2>') < html.indexOf('What the run opened and started'))
  assert.match(html, /<b>Journey:<\/b> something new/)
  assert.match(html, /<b>Stages:<\/b> investigation, feature/)
  assert.match(html, /<h3>Playbooks opened \(1\)<\/h3><ul><li><code>playbooks\/feature\.md/)
  assert.match(html, /<h3>Tools opened \(1\)<\/h3>/)
  assert.match(html, /<h3>Principles opened \(1\)<\/h3>/)
  assert.match(html, /<li>2 × builder on opus<\/li><li>1 × reviewer on opus<\/li><li>1 × &lt;b&gt;x&lt;\/b&gt; on no model given<\/li>/)
  fs.writeFileSync(path.join(folder, 'run.json'), JSON.stringify({ journey: 'bug', opened: 'not a list' }))
  assert.match(fs.readFileSync(build(folder, { html: true }).report, 'utf8'), /<b>Journey:<\/b> bug/)
})

test('a run answers the test of each principle its playbooks name, and a folder with no run or an older run answers none', () => {
  const { folder } = repo()
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'evidence-work-'))
  const put = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(work, file)), { recursive: true })
    fs.writeFileSync(path.join(work, file), text)
  }
  put('playbooks/first.md', '# First\n\n1. Read.\n2. Split it:\n   - per `principles/alpha.md`.\n')
  put('playbooks/opened.md', '# Opened\n\n1. Keep it, per `principles/beta.md`.\n')
  put('principles/alpha.md', '# Alpha\n\nWhen: always.\n\nThe test: did each unit pass on its own?\n')
  put('principles/beta.md', '# Beta\n\nWhen: often.\n\nThe test: did the large file stay out | of the context?\n')
  const evidence = (principles) => write(folder, { claims: [claim()], principles })
  const run = (extra) => fs.writeFileSync(path.join(folder, 'run.json'), JSON.stringify({ stages: ['first', 'none'], ...extra }))
  evidence(undefined)
  assert.equal(build(folder, { work }).claims, 1)
  // A run opened before the rule has no list of playbooks.
  run({})
  assert.equal(build(folder, { work }).claims, 1)
  run({ playbooks: ['opened'] })
  assert.throws(() => build(folder, { work }), /alpha \(named in playbooks\/first\.md step 2\), beta \(named in playbooks\/opened\.md step 1\)/)
  // A tool the run opened asks for the principles it names. A run opened before that rule has no list of tools.
  // A principle with no file is never asked for, since evidence.json may not answer it. The lint names its line.
  put('tools/helper.md', '# Helper\n\nProduces help.\n\nRead `principles/beta.md` first.\nThen `principles/gone.md`.\n')
  assert.deepEqual(missingPrincipleLinks(work), [{ where: 'tools/helper.md:6', name: 'gone' }])
  run({ playbooks: [], tools: ['tools/helper.md'] })
  assert.throws(() => build(folder, { work }), /alpha \(named in playbooks\/first\.md step 2\), beta \(named in tools\/helper\.md\)/)
  run({ playbooks: ['opened'], tools: ['tools/helper.md'] })
  for (const [entry, refused] of [
    [{ principle: 'gamma', none: 'x' }, /principles\/gamma\.md does not exist/],
    [{ principle: 'alpha', answer: 'yes' }, /needs "answer".*and "evidence"/],
    [{ principle: 'alpha', none: ' ' }, /why alpha did not apply/],
  ]) {
    evidence([entry])
    assert.throws(() => build(folder, { work }), refused)
  }
  // A pipe or a line break in an answer keeps the row on one line.
  evidence([{ principle: 'alpha', answer: 'Yes, each commit passed.\nAll three.', evidence: 'the test log | of each commit' }, { principle: 'beta', none: 'no file\r\nwas large' }])
  const summary = fs.readFileSync(build(folder, { work }).summary, 'utf8')
  assert.match(summary, /^\| alpha \| playbooks\/first\.md step 2 \| did each unit pass on its own\? \| Yes, each commit passed\. All three\. Shown by: the test log \\\| of each commit \|$/m)
  assert.match(summary, /^\| beta \| playbooks\/opened\.md step 1, tools\/helper\.md \| did the large file stay out \\\| of the context\? \| Did not apply: no file was large \|$/m)
})

test('refuses a folder of files that nothing refers to, and accepts the run baseline', () => {
  const { folder } = repo()
  fs.mkdirSync(path.join(folder, 'treatment', 'round-1'))
  fs.writeFileSync(path.join(folder, 'treatment', 'round-1', 'after.png'), PNG)
  write(folder, { claims: [claim()] })
  assert.throws(() => build(folder), /"treatment\/round-1".*Delete it or refer to it/)
  fs.rmSync(path.join(folder, 'treatment', 'round-1'), { recursive: true })
  fs.mkdirSync(path.join(folder, 'baseline'))
  fs.writeFileSync(path.join(folder, 'baseline', 'help.txt'), 'old\n')
  assert.throws(() => build(folder), /"baseline"/)
  fs.writeFileSync(path.join(folder, 'run.json'), JSON.stringify({ baseline: '.agent-os/evidence/case/baseline' }))
  assert.equal(build(folder).claims, 1)
  fs.mkdirSync(path.join(folder, 'empty'))
  assert.equal(build(folder).claims, 1)
})

test('escapes claims, notes, artifact text, and diffs', () => {
  const { folder, top } = repo()
  fs.writeFileSync(path.join(top, 'app.js'), 'export const value = "<script>alert(1)</script>"\n')
  fs.writeFileSync(path.join(folder, 'treatment', 'after.txt'), '<script>alert(2)</script>\n')
  write(folder, {
    claims: [claim({ claim: '<script>alert(3)</script>', treatment: { text: 'treatment/after.txt', note: '<img src=x onerror=alert(4)>' } })],
    decisions: [{ decision: '<b>bold</b>', reason: '<script>alert(5)</script>' }],
    changes: { core: [{ file: 'app.js', note: '<script>alert(6)</script>' }] },
  })
  const html = fs.readFileSync(build(folder, { html: true }).report, 'utf8')
  assert.doesNotMatch(html, /<script/i)
  assert.doesNotMatch(html, /<img src=x/)
  assert.match(html, /&lt;script&gt;alert\(1\)/)
  assert.match(html, /&lt;script&gt;alert\(2\)/)
})

test('check fails once the code or evidence.json changes after the report was built', () => {
  const { folder, top } = repo()
  write(folder, { claims: [claim()] })
  build(folder)
  assert.match(check(folder), /^[0-9a-f]{40} [0-9a-f]{12}$/)
  const earlier = new Date(fs.statSync(path.join(folder, 'evidence.json')).mtimeMs - 5000)
  fs.utimesSync(path.join(folder, 'summary.md'), earlier, earlier)
  assert.throws(() => check(folder), /evidence\.json changed after the report was built/)
  build(folder)
  assert.ok(check(folder))
  fs.writeFileSync(path.join(top, 'app.js'), 'export const value = 2\n')
  assert.throws(() => check(folder), /older than the code/)
})

test('leaves the evidence folder out of the diff section', () => {
  const { folder, top } = repo()
  fs.writeFileSync(path.join(top, 'app.js'), 'export const value = 2\n')
  write(folder, { claims: [claim()] })
  const html = fs.readFileSync(build(folder, { html: true }).report, 'utf8')
  assert.match(html, /<code>app\.js<\/code>/)
  assert.doesNotMatch(html, /evidence\/case\/evidence\.json/)
})

test('a report built without a run file shows the revised check it names', () => {
  const { folder } = repo()
  const evidence = { claims: [claim()], acceptance: 'Measure typing lag', decisionRevision: 2 }
  write(folder, evidence)
  const summary = fs.readFileSync(build(folder).summary, 'utf8')
  assert.match(summary, /^Decision revision: 2$/m)
  assert.match(summary, /^Acceptance check: Measure typing lag$/m)
  check(folder)
  for (const acceptance of ['', 'one\ntwo', null, undefined]) {
    write(folder, { ...evidence, acceptance })
    assert.throws(() => build(folder), /acceptance/)
  }
  for (const decisionRevision of [0, -1, 1.5, '2', null]) {
    write(folder, { ...evidence, decisionRevision })
    assert.throws(() => build(folder), /decisionRevision/)
  }
})
