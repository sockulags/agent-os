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

for (const packages of [undefined, ['agent-os-core'], ['agent-os-core', 'agent-os-dev']]) {
  test('Classic migration needs an explicit choice for ' + (packages?.join() || 'schema 1'), async t => {
    const { file, read, profile, cli } = fixture(t)
    const old = file('.codex', 'skills', 'plan-work')
    fs.mkdirSync(old, { recursive: true })
    fs.writeFileSync(path.join(old, 'SKILL.md'), 'installed')
    const manifest = JSON.stringify({ schemaVersion: packages ? 2 : 1, package: '@sockulags/agent-os',
      version: '0.19.1', skills: ['plan-work'], packages })
    fs.writeFileSync(file('.codex', 'skills', INSTALL_MANIFEST), manifest)
    const group = marker => ({ hooks: [{ type: 'command', command: 'node old hook --agent-os-hook=' + marker }] })
    const hooks = JSON.stringify({ hooks: { Stop: [group('quality-ratchet'), group('personal')],
      PreToolUse: [group('guards')], SessionStart: [group('guards')] } })
    fs.writeFileSync(file('.codex', 'hooks.json'), hooks)
    for (const command of ['update', 'install']) {
      await assert.rejects(cli(command, '--platform', 'both', '--yes'), /--package work/)
      assert.ok(!fs.existsSync(file('.claude')))
      assert.equal(read('.codex', 'skills', INSTALL_MANIFEST), manifest)
      assert.equal(read('.codex', 'hooks.json'), hooks)
    }
    for (const pkg of ['all', 'core']) await assert.rejects(cli('update', '--platform', 'codex', '--package', pkg, '--yes'), /0.19.1/)
    await cli('update', '--platform', 'both', '--package', 'work', '--yes')
    assert.deepEqual(profile('.codex'), ['agent-os-work'])
    assert.ok(!fs.existsSync(old))
    assert.match(read('.codex', 'hooks.json'), /--agent-os-hook=personal/)
    assert.doesNotMatch(read('.codex', 'hooks.json'), /quality-ratchet|--agent-os-hook=guards/)
    assert.equal(await cli('doctor', '--offline'), 0)
  })
}

test('native installs refuse implicit migration before changing either host', async t => {
  const { cli, file } = fixture(t)
  fs.mkdirSync(file('.codex', 'plugins', 'cache', 'agent-os', 'agent-os-core', '0.20.0'), { recursive: true })
  await assert.rejects(cli('update', '--method', 'plugin', '--platform', 'both', '--yes'), /--package work/)
  fs.mkdirSync(file('.claude', 'plugins'), { recursive: true })
  fs.writeFileSync(file('.claude', 'plugins', 'installed_plugins.json'), JSON.stringify({ plugins: {
    'agent-os-dev@agent-os-marketplace': [{ scope: 'user' }]
  } }))
  await assert.rejects(cli('install', '--method', 'plugin', '--platform', 'claude', '--yes'), /--package work/)
})

test('an unmanaged work skill prevents unintended changes across hosts', async t => {
  const { cli, file, read } = fixture(t)
  const skill = file('.codex', 'skills', 'work')
  fs.mkdirSync(skill, { recursive: true })
  fs.writeFileSync(path.join(skill, 'SKILL.md'), 'user skill')
  await assert.rejects(cli('install', '--platform', 'both', '--yes'), /work/)
  assert.equal(read('.codex', 'skills', 'work', 'SKILL.md'), 'user skill')
  assert.ok(!fs.existsSync(file('.claude', 'skills', 'work')))
})

test('a native install plans only the Work plugin on each host', () => {
  const steps = buildPlan({ command: 'install', platform: 'both', method: 'plugin', scope: 'user' })
  const installs = steps.filter(step => ['install', 'add'].includes(step.args[1]))
  assert.deepEqual(installs.map(step => step.args[2]), ['agent-os-work@agent-os-marketplace', 'agent-os-work@agent-os'])
})
