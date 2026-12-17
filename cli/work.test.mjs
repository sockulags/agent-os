import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { buildPlan, INSTALL_MANIFEST, run } from './index.mjs'

function fixture(t) {
  const homeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'work home '))
  t.after(() => fs.rmSync(homeDir, { recursive: true, force: true }))
  const file = (...parts) => path.join(homeDir, ...parts)
  const read = (...parts) => fs.readFileSync(file(...parts), 'utf8')
  const profile = host => JSON.parse(read(host, 'skills', INSTALL_MANIFEST)).packages
  const cli = (...args) => run(args, { homeDir, cwd: homeDir, input: { isTTY: false }, output: { write() {} } })
  return { file, read, profile, cli }
}

test('direct installs and repeat updates use Work, preserve user content and detect hook drift', async t => {
  const { file, read, profile, cli } = fixture(t)
  fs.mkdirSync(file('.claude'))
  fs.writeFileSync(file('.claude', 'CLAUDE.md'), 'Use Swedish.\n')
  fs.writeFileSync(file('.claude', 'settings.json'), JSON.stringify({
    theme: 'dark', hooks: { Stop: [{ hooks: [{ type: 'command', command: 'my-command' }] }] }
  }))
  for (const command of ['install', 'update']) {
    await cli(command, '--platform', 'both', '--yes')
    for (const host of ['.claude', '.codex']) {
      assert.deepEqual(profile(host), ['agent-os-work'])
      assert.match(read(host, 'skills', 'work', 'SKILL.md'), /# Work/)
      assert.ok(fs.existsSync(file(host, 'skills', 'create-verify-skill', 'SKILL.md')))
      assert.ok(!fs.existsSync(file(host, 'skills', 'plan-work')))
    }
    assert.match(read('.claude', 'CLAUDE.md'), /Use Swedish\.[\s\S]*# Agent OS Work/)
    const settings = JSON.parse(read('.claude', 'settings.json'))
    assert.equal(settings.theme, 'dark')
    assert.match(JSON.stringify(settings.hooks.Stop), /my-command/)
    assert.equal(settings.hooks.Stop.length, 2)
    assert.equal(await cli('doctor', '--offline'), 0)
  }
  fs.writeFileSync(file('.codex', 'hooks.json'), '{}')
  assert.equal(await cli('doctor', '--offline'), 1)
})

test('classic updates keep their profile and switching replaces only managed skills, policy and hooks', async t => {
  const { file, read, profile, cli } = fixture(t)
  const apply = (...args) => cli('update', '--platform', 'codex', '--yes', ...args)
  await apply('--package', 'all')
  await apply()
  assert.deepEqual(profile('.codex'), ['agent-os-core', 'agent-os-dev'])
  assert.match(read('.codex', 'hooks.json'), /quality-ratchet/)
  await apply('--package', 'work')
  assert.deepEqual(profile('.codex'), ['agent-os-work'])
  assert.doesNotMatch(read('.codex', 'hooks.json'), /quality-ratchet|--agent-os-hook=guards/)
  assert.match(read('.codex', 'AGENTS.md'), /# Agent OS Work/)
  assert.ok(!fs.existsSync(file('.codex', 'skills', 'plan-work')))
  await apply('--package', 'core')
  await apply()
  assert.deepEqual(profile('.codex'), ['agent-os-core'])
  assert.doesNotMatch(read('.codex', 'hooks.json'), /--agent-os-hook=/)
  assert.doesNotMatch(read('.codex', 'AGENTS.md'), /# Agent OS Work/)
  assert.ok(!fs.existsSync(file('.codex', 'skills', 'work')))
  assert.equal(await cli('doctor', '--offline'), 0)
})

test('an unmanaged work skill or mixed profiles prevent unintended changes across hosts', async t => {
  const { cli, file, read, profile } = fixture(t)
  const skill = file('.codex', 'skills', 'work')
  fs.mkdirSync(skill, { recursive: true })
  fs.writeFileSync(path.join(skill, 'SKILL.md'), 'user skill')
  await assert.rejects(cli('install', '--platform', 'both', '--yes'), /work/)
  assert.equal(read('.codex', 'skills', 'work', 'SKILL.md'), 'user skill')
  assert.ok(!fs.existsSync(file('.claude', 'skills', 'work')))
  await cli('install', '--platform', 'codex', '--package', 'core', '--yes')
  await cli('install', '--platform', 'claude', '--yes')
  await assert.rejects(cli('update', '--platform', 'both', '--yes'), /different packages/)
  assert.deepEqual(profile('.codex'), ['agent-os-core'])
  assert.deepEqual(profile('.claude'), ['agent-os-work'])
})

test('a native install plans only the Work plugin on each host', () => {
  const steps = buildPlan({ command: 'install', platform: 'both', method: 'plugin', scope: 'user' })
  const installs = steps.filter(step => ['install', 'add'].includes(step.args[1]))
  assert.deepEqual(installs.map(step => step.args[2]), ['agent-os-work@agent-os-marketplace', 'agent-os-work@agent-os'])
})
