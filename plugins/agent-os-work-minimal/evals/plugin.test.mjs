import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const read = file => fs.readFileSync(path.resolve(root, file), 'utf8')
const skills = fs.readdirSync(path.join(root, 'skills')).sort()
const commands = ['check-minimal', 'create-verify-skill-minimal', 'work-minimal']

test('keep the exact ten sentences first, with three commands and automatic categories', () => {
  const core = read('evals/ten.txt').trim()
  assert.equal(core.split('\n').length, 10)
  assert.ok(read('skills/work-minimal/SKILL.md').includes('# Work Minimal\n\n' + core + '\n'))
  assert.deepEqual(skills.filter(n => !n.startsWith('minimal-')), commands)
  const [manual, automatic] = read('docs/skills.md').split('## Automatic categories')
  const rows = []
  for (const [source, explicit] of [[manual, true], [automatic, false]]) {
    for (const line of source.split('\n').filter(l => l.startsWith('| ['))) {
      const [, link, ...cases] = line.split('|').map(x => x.trim())
      const [, name] = link.match(/^\[([a-z-]+)\]\(\.\.\/skills\/\1\/SKILL\.md\)$/)
      assert.equal(new Set(cases.filter(Boolean)).size, 4)
      assert.equal(commands.includes(name), explicit)
      const skill = read('skills/' + name + '/SKILL.md')
      if (!explicit) {
        assert.match(skill, /^description: Use during Work Minimal when /m)
        assert.doesNotMatch(skill, /disable-model-invocation/)
        assert.ok(!fs.existsSync(path.join(root, 'skills', name, 'agents/openai.yaml')))
      }
      rows.push(name)
    }
  }
  assert.deepEqual(rows.sort(), skills)
  assert.equal(rows.length - commands.length, 14)
  assert.ok(!fs.existsSync(path.join(root, 'hooks')))
})

function fixture(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'minimal-hosts-'))
  t.after(() => fs.rmSync(home, { recursive: true, force: true }))
  const env = { ...process.env, HOME: home, USERPROFILE: home, CODEX_HOME: path.join(home, '.codex') }
  function node(script, args, expected = 0, input) {
    const result = spawnSync(process.execPath, [path.join(root, script), ...args],
      { env, cwd: home, input, encoding: 'utf8' })
    assert.equal(result.status, expected, result.stderr + result.stdout)
    return result.stdout
  }
  const install = (args, code) => node('scripts/install.mjs', args, code)
  return { home, install, node }
}

test('install, refresh and remove alongside real Work on both hosts without touching it', t => {
  const { home, install, node } = fixture(t)
  const full = () => node('../../cli/index.mjs', ['install', '--platform', 'both', '--yes', '--no-policy'])
  full()
  const roots = ['.codex', '.claude'].map(host => path.join(home, host, 'skills'))
  const checks = roots.flatMap(dir => [path.join(dir, 'work/SKILL.md'), path.join(dir, '.agent-os-install.json'),
    path.join(dir, '..', dir.includes('.codex') ? 'hooks.json' : 'settings.json')])
  const original = checks.map(read)
  install(['both'])
  assert.deepEqual(checks.map(read), original)
  assert.equal(install(['both']), '')
  fs.rmSync(path.join(roots[0], 'minimal-verification'), { recursive: true })
  install(['both'])
  for (const dir of roots) {
    for (const name of skills) {
      const skill = 'skills/' + name + '/SKILL.md'
      assert.equal(read(path.join(dir, '..', skill)), read(skill))
    }
    assert.ok(fs.existsSync(path.join(dir, 'work-minimal/scripts/evidence.mjs')))
  }
  install(['both', '--remove'])
  assert.deepEqual(checks.map(read), original)
  for (const dir of roots) for (const name of skills) assert.ok(!fs.existsSync(path.join(dir, name)))
})

test('preflight both hosts before writes, protect personal and modified skills', t => {
  const { home, install } = fixture(t)
  const personal = path.join(home, '.claude/skills/work-minimal')
  fs.mkdirSync(personal, { recursive: true })
  install(['both'], 1)
  assert.ok(!fs.existsSync(path.join(home, '.codex/skills/work-minimal')))
  fs.rmdirSync(personal)
  install(['both'])
  const edited = path.join(personal, 'SKILL.md')
  fs.appendFileSync(edited, 'private edit')
  install(['both'], 1)
  install(['both', '--remove'], 1)
  assert.ok(read(edited).endsWith('private edit'))
  assert.ok(fs.existsSync(path.join(home, '.codex/skills/work-minimal')))
})

test('Minimal leaves the released prompt hook idle', t => {
  const { home, node } = fixture(t)
  for (const prompt of ['$work-minimal build', '/work-minimal plan', '/agent-os-work-minimal:work-minimal fix',
    '$check-minimal review', '$create-verify-skill-minimal prepare']) {
    const output = node('../agent-os-work/scripts/gate.mjs', ['hook'], 0,
      JSON.stringify({ hook_event_name: 'UserPromptSubmit', prompt, cwd: home, session_id: 'trial' }))
    assert.deepEqual(JSON.parse(output || '{}'), {})
  }
})
