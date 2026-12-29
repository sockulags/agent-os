import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { PassThrough } from 'node:stream'
import test, { after } from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  buildPlan,
  executeInstall,
  hookConfigPath,
  INSTALL_MANIFEST,
  PACKAGE_NAME,
  parseArgs,
  planHookRemoval,
  planPolicyUpdate,
  policyBlockVersion,
  resolveOptions,
  run,
  SAFEGUARD_WARNING,
  targetSkillRoot,
  VERSION
} from './index.mjs'
import { compareVersions, latestPublishedVersion } from './doctor.mjs'

const temporaryRoots = []

function temporaryRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-os-cli-'))
  temporaryRoots.push(root)
  return root
}

function silentOutput() {
  return { write() {} }
}

function packageRootForTest() {
  return path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
}

after(() => {
  for (const root of temporaryRoots) fs.rmSync(root, { recursive: true, force: true })
})

const retired = event => ({ hooks: [{ type: 'command', command: '"/opt/my node/node" "/skills/work/scripts/gate.mjs" hook --agent-os-hook=' + event }] })

test('defaults to guided direct install', () => {
  assert.deepEqual(parseArgs([]), {
    command: 'install',
    platform: null,
    method: null,
    scope: null,
    policy: null,
    yes: false,
    dryRun: false,
    help: false,
    version: false,
    offline: false
  })
})

test('parses non-interactive direct update flags', () => {
  assert.deepEqual(parseArgs([
    'update',
    '--platform=both',
    '--method',
    'direct',
    '--scope',
    'project',
    '--no-policy',
    '--yes'
  ]), {
    command: 'update',
    platform: 'both',
    method: 'direct',
    scope: 'project',
    policy: false,
    yes: true,
    dryRun: false,
    help: false,
    version: false,
    offline: false
  })
})

test('supports Claude Code as a platform alias and upgrade as update', () => {
  assert.deepEqual(parseArgs(['upgrade', '--platform', 'claude-code', '--yes']), {
    command: 'update',
    platform: 'claude',
    method: null,
    scope: null,
    policy: null,
    yes: true,
    dryRun: false,
    help: false,
    version: false,
    offline: false
  })
})

test('prints scoped npm commands and explains the direct default', async () => {
  const chunks = []
  await run(['--help'], { output: { write: (chunk) => chunks.push(chunk) } })
  const help = chunks.join('')
  assert.match(help, /npx @sockulags\/agent-os install/)
  assert.match(help, /does not require Codex or Claude Code CLI/)
  assert.match(help, /--method <name>\s+direct \(default\) or plugin/)
})

test('runs when invoked through a bin symlink as npm and npx do', { skip: process.platform === 'win32' }, () => {
  const binDir = path.join(temporaryRoot(), 'node_modules', '.bin')
  fs.mkdirSync(binDir, { recursive: true })
  const bin = path.join(binDir, 'agent-os')
  fs.symlinkSync(path.join(packageRootForTest(), 'cli', 'index.mjs'), bin)
  const result = spawnSync(process.execPath, [bin, '--version'], { encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.stdout.trim(), VERSION)
})

test('rejects conflicting policy flags and direct local scope', async () => {
  assert.throws(() => parseArgs(['install', '--policy', '--no-policy']), /one of --policy and --no-policy/)
  await assert.rejects(
    resolveOptions(parseArgs([
      'install', '--platform', 'codex', '--method', 'direct', '--scope', 'local', '--yes'
    ]), { input: { isTTY: false }, output: { isTTY: false } }),
    /Local scope is available only with --method plugin/
  )
})

test('requires explicit non-interactive choices', async () => {
  await assert.rejects(
    resolveOptions(parseArgs(['install']), {
      input: { isTTY: false },
      output: { isTTY: false }
    }),
    /--yes with explicit options/
  )
})

test('builds direct filesystem plans without marketplace commands', () => {
  const root = temporaryRoot()
  const plan = buildPlan({
    command: 'install',
    platform: 'both',
    method: 'direct',
    scope: 'user',
    policy: false
  }, { homeDir: root, cwd: root })
  assert.deepEqual(plan.map((step) => step.kind), ['install-skills', 'remove-retired-hooks', 'install-skills', 'remove-retired-hooks'])
  assert.deepEqual(plan.map((step) => step.command), ['filesystem', 'filesystem', 'filesystem', 'filesystem'])
  assert.equal(plan[0].args[0], path.join(root, '.claude', 'skills'))
  assert.equal(plan[1].args[0], path.join(root, '.claude', 'settings.json'))
  assert.equal(plan[2].args[0], path.join(root, '.codex', 'skills'))
  assert.equal(plan[3].args[0], path.join(root, '.codex', 'hooks.json'))
})

test('maps project and user targets for both hosts', () => {
  const root = temporaryRoot()
  const project = path.join(root, 'project')
  assert.equal(targetSkillRoot('codex', 'user', { homeDir: root, cwd: project }), path.join(root, '.codex', 'skills'))
  assert.equal(targetSkillRoot('claude', 'user', { homeDir: root, cwd: project }), path.join(root, '.claude', 'skills'))
  assert.equal(targetSkillRoot('codex', 'project', { homeDir: root, cwd: project }), path.join(project, '.agents', 'skills'))
  assert.equal(targetSkillRoot('claude', 'project', { homeDir: root, cwd: project }), path.join(project, '.claude', 'skills'))
})

test('installs both hosts and policy without either host CLI', async () => {
  const root = temporaryRoot()
  const homeDir = path.join(root, 'home')
  const cwd = path.join(root, 'project')
  await executeInstall({
    command: 'install',
    platform: 'both',
    method: 'direct',
    scope: 'user',
    policy: true
  }, {
    output: silentOutput(),
    homeDir,
    cwd,
    exists: () => { throw new Error('host CLI lookup must not run') },
    execute: () => { throw new Error('external command must not run') }
  })

  for (const agent of ['.claude', '.codex']) {
    const skillsRoot = path.join(homeDir, agent, 'skills')
    assert.equal(fs.existsSync(path.join(skillsRoot, 'build-or-fix', 'SKILL.md')), true)
    const manifest = JSON.parse(fs.readFileSync(path.join(skillsRoot, INSTALL_MANIFEST), 'utf8'))
    assert.equal(manifest.package, PACKAGE_NAME)
    assert.equal(manifest.version, VERSION)
    assert.equal(manifest.schemaVersion, 2)
    assert.ok(manifest.skills.includes('build-or-fix'))
    assert.equal(fs.existsSync(path.join(homeDir, agent, agent === '.claude' ? 'settings.json' : 'hooks.json')), false)
  }
  assert.match(fs.readFileSync(path.join(homeDir, '.claude', 'CLAUDE.md'), 'utf8'), /BEGIN AGENT OS/)
  assert.match(fs.readFileSync(path.join(homeDir, '.codex', 'AGENTS.md'), 'utf8'), /BEGIN AGENT OS/)
})

test('maps direct hook configuration paths for user and project scopes', () => {
  const root = temporaryRoot()
  const project = path.join(root, 'project')
  assert.equal(hookConfigPath('claude', 'user', { homeDir: root, cwd: project }), path.join(root, '.claude', 'settings.json'))
  assert.equal(hookConfigPath('codex', 'user', { homeDir: root, cwd: project }), path.join(root, '.codex', 'hooks.json'))
  assert.equal(hookConfigPath('claude', 'project', { homeDir: root, cwd: project }), path.join(project, '.claude', 'settings.json'))
  assert.equal(hookConfigPath('codex', 'project', { homeDir: root, cwd: project }), path.join(project, '.codex', 'hooks.json'))
})

test('hook write failure restores both direct skill installs and preserves host configs byte-for-byte', async () => {
  const root = temporaryRoot()
  const homeDir = path.join(root, 'home')
  const claudeConfig = path.join(homeDir, '.claude', 'settings.json')
  const codexConfig = path.join(homeDir, '.codex', 'hooks.json')
  const claudeText = JSON.stringify({ theme: 'dark', hooks: { Stop: [retired('work')] } })
  const codexText = JSON.stringify({ custom: true, hooks: { Stop: [retired('work')] } })
  for (const [file, content] of [[claudeConfig, claudeText], [codexConfig, codexText]]) {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, content)
  }

  const skillRoots = [
    path.join(homeDir, '.claude', 'skills'),
    path.join(homeDir, '.codex', 'skills')
  ]
  for (const skillsRoot of skillRoots) {
    const privateFile = path.join(skillsRoot, 'private-skill', 'SKILL.md')
    fs.mkdirSync(path.dirname(privateFile), { recursive: true })
    fs.writeFileSync(privateFile, 'developer-owned\n')
  }

  const failingFs = Object.create(fs)
  let injected = false
  failingFs.writeFileSync = (target, ...args) => {
    const isCodexHookTemporary = path.dirname(target) === path.dirname(codexConfig) &&
      path.basename(target).startsWith('.hooks.json.agent-os-')
    if (!injected && isCodexHookTemporary) {
      injected = true
      throw new Error('injected hook write failure')
    }
    return fs.writeFileSync(target, ...args)
  }

  await assert.rejects(
    executeInstall({ command: 'install', platform: 'both', method: 'direct', scope: 'user', policy: false }, {
      output: silentOutput(), homeDir, cwd: root, fsImpl: failingFs
    }),
    /injected hook write failure/
  )

  assert.equal(injected, true)
  assert.equal(fs.readFileSync(claudeConfig, 'utf8'), claudeText)
  assert.equal(fs.readFileSync(codexConfig, 'utf8'), codexText)
  for (const skillsRoot of skillRoots) {
    assert.equal(fs.readFileSync(path.join(skillsRoot, 'private-skill', 'SKILL.md'), 'utf8'), 'developer-owned\n')
    assert.equal(fs.existsSync(path.join(skillsRoot, INSTALL_MANIFEST)), false)
    assert.equal(fs.existsSync(path.join(skillsRoot, 'build-or-fix')), false)
    assert.equal(fs.existsSync(path.join(skillsRoot, 'build-or-fix')), false)
    assert.deepEqual(fs.readdirSync(skillsRoot).filter((name) => name.startsWith('.agent-os-transaction-')), [])
  }
  for (const file of [claudeConfig, codexConfig]) {
    assert.deepEqual(fs.readdirSync(path.dirname(file)).filter((name) => name.endsWith('.tmp')), [])
  }
})

test('post-commit backup cleanup failure never rolls back installed skills or hooks', async () => {
  const root = temporaryRoot()
  const homeDir = path.join(root, 'home')
  const options = {
    command: 'install', platform: 'both', method: 'direct', scope: 'user', policy: false
  }
  await executeInstall(options, { output: silentOutput(), homeDir, cwd: root })

  const skillRoots = [
    path.join(homeDir, '.claude', 'skills'),
    path.join(homeDir, '.codex', 'skills')
  ]
  const failingFs = Object.create(fs)
  let firstBackupRemoved = false
  let injected = false
  let rollbackAttempted = false
  failingFs.rmSync = (target, rmOptions) => {
    const isTransactionBackup = path.basename(target).startsWith('.agent-os-transaction-')
    if (isTransactionBackup && path.dirname(target) === skillRoots[0]) {
      firstBackupRemoved = true
    } else if (!injected && firstBackupRemoved && isTransactionBackup &&
        path.dirname(target) === skillRoots[1]) {
      injected = true
      throw new Error('injected post-commit cleanup failure')
    } else if (injected && skillRoots.some((skillsRoot) => path.dirname(target) === skillsRoot)) {
      rollbackAttempted = true
    }
    return fs.rmSync(target, rmOptions)
  }

  await assert.rejects(
    executeInstall({ ...options, command: 'update' }, {
      output: silentOutput(), homeDir, cwd: root, fsImpl: failingFs
    }),
    /direct install committed, but failed to clean transaction backups: injected post-commit cleanup failure.*not rolled back/
  )

  assert.equal(firstBackupRemoved, true)
  assert.equal(injected, true)
  assert.equal(rollbackAttempted, false)
  for (const skillsRoot of skillRoots) {
    const manifest = JSON.parse(fs.readFileSync(path.join(skillsRoot, INSTALL_MANIFEST), 'utf8'))
    assert.equal(manifest.schemaVersion, 2)
    assert.equal(manifest.skills.includes('build-or-fix'), true)
    for (const name of manifest.skills) assert.equal(fs.existsSync(path.join(skillsRoot, name)), true)

  }
  assert.deepEqual(fs.readdirSync(skillRoots[0]).filter((name) =>
    name.startsWith('.agent-os-transaction-')), [])
  assert.equal(fs.readdirSync(skillRoots[1]).filter((name) =>
    name.startsWith('.agent-os-transaction-')).length, 1)
})

test('updates only managed skills and preserves unrelated skills', async () => {
  const root = temporaryRoot()
  const homeDir = path.join(root, 'home')
  const options = {
    command: 'install',
    platform: 'codex',
    method: 'direct',
    scope: 'user',
    policy: false
  }
  await executeInstall(options, { output: silentOutput(), homeDir, cwd: root })

  const skillsRoot = path.join(homeDir, '.codex', 'skills')
  const managedFile = path.join(skillsRoot, 'build-or-fix', 'SKILL.md')
  const foreignFile = path.join(skillsRoot, 'my-private-skill', 'SKILL.md')
  fs.writeFileSync(managedFile, 'stale managed content\n')
  fs.mkdirSync(path.dirname(foreignFile), { recursive: true })
  fs.writeFileSync(foreignFile, 'private content\n')

  await executeInstall({ ...options, command: 'update' }, { output: silentOutput(), homeDir, cwd: root })
  assert.notEqual(fs.readFileSync(managedFile, 'utf8'), 'stale managed content\n')
  assert.equal(fs.readFileSync(foreignFile, 'utf8'), 'private content\n')
})

test('refuses to overwrite a same-name skill without an Agent OS manifest', async () => {
  const root = temporaryRoot()
  const homeDir = path.join(root, 'home')
  const collision = path.join(homeDir, '.codex', 'skills', 'build-or-fix', 'SKILL.md')
  fs.mkdirSync(path.dirname(collision), { recursive: true })
  fs.writeFileSync(collision, 'developer-owned\n')

  await assert.rejects(
    executeInstall({
      command: 'install',
      platform: 'codex',
      method: 'direct',
      scope: 'user',
      policy: false
    }, { output: silentOutput(), homeDir, cwd: root }),
    /Refusing to overwrite unmanaged skills.*build-or-fix/
  )
  assert.equal(fs.readFileSync(collision, 'utf8'), 'developer-owned\n')
  assert.equal(fs.existsSync(path.join(homeDir, '.codex', 'skills', INSTALL_MANIFEST)), false)
})

test('policy planning preserves surrounding text and rejects malformed markers', () => {
  const policy = '# Policy\n'
  const original = 'before\n\n<!-- BEGIN AGENT OS -->\nold\n<!-- END AGENT OS -->\nafter\n'
  const updated = planPolicyUpdate(original, policy)
  assert.equal(updated.status, 'UPDATED')
  assert.equal(updated.content, 'before\n\n<!-- BEGIN AGENT OS -->\n# Policy\n<!-- END AGENT OS -->\nafter\n')
  assert.throws(
    () => planPolicyUpdate('<!-- BEGIN AGENT OS -->\nbroken\n', policy),
    /Malformed Agent OS policy markers/
  )

  const versioned = planPolicyUpdate(updated.content, policy, '9.9.9')
  assert.equal(versioned.status, 'UPDATED')
  assert.equal(policyBlockVersion(versioned.content), '9.9.9')
  assert.match(versioned.content, /<!-- BEGIN AGENT OS -->\n<!-- agent-os version 9\.9\.9 -->\n# Policy\n/)
  assert.equal(planPolicyUpdate(versioned.content, policy, '9.9.9').status, 'OK')
  assert.equal(policyBlockVersion('no block here'), null)
})

test('malformed policy markers abort before direct skill installation', async () => {
  const root = temporaryRoot()
  const homeDir = path.join(root, 'home')
  const target = path.join(homeDir, '.codex', 'AGENTS.md')
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, '<!-- BEGIN AGENT OS -->\nbroken\n')

  await assert.rejects(
    executeInstall({
      command: 'install',
      platform: 'codex',
      method: 'direct',
      scope: 'user',
      policy: true
    }, { output: silentOutput(), homeDir, cwd: root }),
    /Malformed Agent OS policy markers/
  )
  assert.equal(fs.existsSync(path.join(homeDir, '.codex', 'skills')), false)
})

test('plugin mode still requires only the selected host CLI', async () => {
  const calls = []
  await assert.rejects(
    executeInstall({
      command: 'install',
      platform: 'codex',
      method: 'plugin',
      scope: 'user',
      policy: false
    }, {
      output: silentOutput(),
      exists: () => false,
      execute: (...args) => calls.push(args)
    }),
    /Native plugin mode requires the selected host CLIs.*Codex/s
  )
  assert.deepEqual(calls, [])
})

test('plugin update skips Git refresh for a registered local Codex marketplace', async () => {
  const calls = []
  await executeInstall({
    command: 'update',
    platform: 'codex',
    method: 'plugin',
    scope: 'user',
    policy: false
  }, {
    output: silentOutput(),
    exists: () => true,
    execute: (command, args) => {
      calls.push([command, args])
      if (args.join(' ') === 'plugin marketplace list --json') {
        return { status: 0, stdout: JSON.stringify({ marketplaces: [{ name: 'agent-os' }] }), stderr: '' }
      }
      if (args.join(' ') === 'plugin list --json') {
        return {
          status: 0,
          stdout: JSON.stringify({ installed: [{
            marketplaceName: 'agent-os',
            marketplaceSource: { sourceType: 'local' }
          }] }),
          stderr: ''
        }
      }
      return { status: 0, stdout: '', stderr: '' }
    }
  })

  assert.deepEqual(calls.map((call) => call[1]), [
    ['plugin', 'marketplace', 'list', '--json'],
    ['plugin', 'list', '--json'],
    ['plugin', 'add', 'agent-os@agent-os'],
  ])
})

test('doctor finds no installation and suggests install', async () => {
  const root = temporaryRoot()
  let text = ''
  const code = await run(['doctor', '--offline'], {
    output: { write(chunk) { text += chunk } }, homeDir: path.join(root, 'home'), cwd: root
  })
  assert.equal(code, 0)
  assert.match(text, /no Agent OS installation found/)
})

function snapshotTree(root) {
  const entries = []
  const visit = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const file = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        entries.push(['dir', path.relative(root, file)])
        visit(file)
      } else {
        entries.push(['file', path.relative(root, file), fs.readFileSync(file, 'utf8')])
      }
    }
  }
  visit(root)
  return entries
}

async function runDoctor(homeDir, cwd, args = ['doctor', '--offline'], extra = {}) {
  let text = ''
  const code = await run(args, { output: { write(chunk) { text += chunk } }, homeDir, cwd, ...extra })
  return { code, text }
}

test('doctor reports broken install files as findings instead of crashing, and writes nothing', async () => {
  const root = temporaryRoot()
  const homeDir = path.join(root, 'home')
  const cwd = path.join(root, 'project')
  fs.mkdirSync(cwd, { recursive: true })
  fs.mkdirSync(path.join(homeDir, '.claude', 'skills'), { recursive: true })
  fs.writeFileSync(path.join(homeDir, '.claude', 'skills', INSTALL_MANIFEST), 'null')
  fs.mkdirSync(path.join(homeDir, '.claude', 'CLAUDE.md'), { recursive: true })
  fs.mkdirSync(path.join(homeDir, '.claude', 'plugins'), { recursive: true })
  fs.writeFileSync(path.join(homeDir, '.claude', 'plugins', 'installed_plugins.json'),
    JSON.stringify({ plugins: { 'agent-os@m': [null, 5, 'text'] } }))
  fs.mkdirSync(path.join(homeDir, '.codex', 'plugins'), { recursive: true })
  fs.writeFileSync(path.join(homeDir, '.codex', 'plugins', 'cache'), 'not a directory')
  await executeInstall({
    command: 'install', platform: 'codex', method: 'direct', scope: 'project', policy: false
  }, { output: silentOutput(), homeDir, cwd })
  fs.mkdirSync(path.join(cwd, '.codex', 'hooks.json'), { recursive: true })

  const before = snapshotTree(root)
  const result = await runDoctor(homeDir, cwd)
  assert.deepEqual(snapshotTree(root), before)
  assert.equal(result.code, 1, result.text)
  assert.match(result.text, /DRIFT claude direct user .*is not a readable Agent OS install manifest.*Move it aside/)
  assert.match(result.text, /WARN {2}claude global policy .*cannot read the file/)
  assert.doesNotMatch(result.text, /no Agent OS installation found/)
})

test('doctor covers plugin caches, duplicates, strays, scopes, and in-place local marketplaces', async () => {
  const root = temporaryRoot()
  const homeDir = path.join(root, 'home')
  const cwd = path.join(root, 'project')
  fs.mkdirSync(cwd, { recursive: true })
  await executeInstall({
    command: 'install', platform: 'codex', method: 'direct', scope: 'user', policy: false
  }, { output: silentOutput(), homeDir, cwd })
  const cache = path.join(homeDir, '.codex', 'plugins', 'cache', 'agent-os', 'agent-os')
  fs.mkdirSync(path.join(cache, '0.1.0'), { recursive: true })
  fs.writeFileSync(path.join(cache, '.DS_Store'), '')
  fs.mkdirSync(path.join(homeDir, '.agents', 'skills', 'build-or-fix'), { recursive: true })
  fs.writeFileSync(path.join(homeDir, '.agents', 'skills', 'build-or-fix', 'SKILL.md'), '---\nname: build-or-fix\n---\n')

  const checkout = path.join(root, 'checkout')
  fs.mkdirSync(path.join(checkout, 'plugins', 'agent-os', '.claude-plugin'), { recursive: true })
  fs.writeFileSync(path.join(checkout, 'plugins', 'agent-os', '.claude-plugin', 'plugin.json'), JSON.stringify({ name: 'agent-os', version: VERSION }))
  const plugins = path.join(homeDir, '.claude', 'plugins')
  fs.mkdirSync(plugins, { recursive: true })
  fs.writeFileSync(path.join(plugins, 'known_marketplaces.json'), JSON.stringify({
    local: { source: { source: 'directory', path: checkout }, installLocation: checkout },
    remote: { source: { source: 'github', repo: 'sockulags/agent-os' } }
  }))
  fs.writeFileSync(path.join(plugins, 'installed_plugins.json'), JSON.stringify({ plugins: {
    'agent-os@local': [{ scope: 'user', version: '0.2.0' }],
    'agent-os@remote': [{ scope: 'project', version: '0.1.0' }]
  } }))

  const { code, text } = await runDoctor(homeDir, cwd)
  assert.equal(code, 1)
  assert.match(text, /DRIFT codex plugin agent-os@agent-os: cached version 0\.1\.0/)
  assert.doesNotMatch(text, /\.DS_Store/)
  assert.match(text, /WARN {2}codex: both the plugin and a direct install are present.*Keep one/)
  assert.match(text, /Agent OS skills outside the managed install: build-or-fix/)
  assert.match(text, /OK {4}claude plugin agent-os@local \(user\): loaded in place from .*version /)
  assert.match(text, /claude plugin update agent-os@remote --scope project/)
})

test('version comparison and the npm lookup tolerate odd input', () => {
  assert.ok(compareVersions('0.16.0', '0.15.9') > 0)
  assert.equal(compareVersions('0.15.0', '0.15.0-beta.1'), 0)
  assert.ok(compareVersions('1.0.0', '0.99.99') > 0)
  const calls = []
  const spawn = (command, options) => {
    calls.push([command, options.shell])
    return { status: 0, stdout: '1.2.3\n' }
  }
  assert.equal(latestPublishedVersion('@sockulags/agent-os', { spawn }), '1.2.3')
  assert.deepEqual(calls, [['npm view @sockulags/agent-os version', true]])
  assert.equal(latestPublishedVersion('@sockulags/agent-os', { spawn: () => ({ status: 1, stdout: '' }) }), null)
  assert.equal(latestPublishedVersion('@sockulags/agent-os', { spawn: () => ({ status: 0, stdout: 'npm warn\n' }) }), null)
  assert.equal(latestPublishedVersion('@sockulags/agent-os', { spawn: () => { throw new Error('spawn failed') } }), null)
  assert.equal(latestPublishedVersion('x; rm -rf /', { spawn }), null)
  assert.equal(calls.length, 1)
})

test('doctor names the recorded Claude plugin key and gives no install advice for an unreadable plugin record', async () => {
  const root = temporaryRoot()
  const homeDir = path.join(root, 'home')
  await executeInstall({
    command: 'install', platform: 'claude', method: 'direct', scope: 'user', policy: false
  }, { output: silentOutput(), homeDir, cwd: root })
  const plugins = path.join(homeDir, '.claude', 'plugins')
  fs.mkdirSync(plugins, { recursive: true })
  fs.writeFileSync(path.join(plugins, 'installed_plugins.json'), JSON.stringify({
    plugins: { 'agent-os@team': [{ scope: 'user', version: VERSION }] }
  }))
  const duplicate = await runDoctor(homeDir, root)
  assert.match(duplicate.text, /Keep one: claude plugin uninstall agent-os@team, or delete/)
  assert.doesNotMatch(duplicate.text, /agent-os@agent-os-marketplace/)

  const unreadableHome = path.join(root, 'unreadable')
  fs.mkdirSync(path.join(unreadableHome, '.claude', 'plugins'), { recursive: true })
  fs.writeFileSync(path.join(unreadableHome, '.claude', 'plugins', 'installed_plugins.json'), '{ not json')
  fs.writeFileSync(path.join(unreadableHome, '.claude', 'CLAUDE.md'), '# Mine\n')
  const unreadable = await runDoctor(unreadableHome, root)
  assert.match(unreadable.text, /WARN {2}claude plugins: cannot read/)
  assert.doesNotMatch(unreadable.text, /no Agent OS installation found/)
  assert.doesNotMatch(unreadable.text, /install --platform claude/)
  assert.match(unreadable.text, /check the plugin record before updating policy/)
})

test('Claude plugin update runs plugin update after install, because install leaves an installed plugin at its old version', async () => {
  const run = async (command) => {
    const calls = []
    await executeInstall({ command, platform: 'claude', method: 'plugin', scope: 'user', policy: false }, {
      output: silentOutput(),
      exists: () => true,
      execute: (program, args) => {
        calls.push(args.join(' '))
        return args.join(' ') === 'plugin marketplace list --json'
          ? { status: 0, stdout: JSON.stringify([{ name: 'agent-os-marketplace' }]), stderr: '' }
          : { status: 0, stdout: '', stderr: '' }
      }
    })
    return calls
  }
  const updated = await run('update')
  for (const plugin of ['agent-os']) {
    const install = updated.indexOf('plugin install ' + plugin + '@agent-os-marketplace --scope user')
    const update = updated.indexOf('plugin update ' + plugin + '@agent-os-marketplace --scope user')
    assert.ok(install >= 0 && update > install, updated.join('\n'))
  }
  const installed = await run('install')
  assert.equal(installed.some((call) => call.startsWith('plugin update ')), false, installed.join('\n'))
})

test('hook removal takes only Agent OS hooks and leaves everything else alone', () => {
  const mine = { matcher: 'Bash', hooks: [{ type: 'command', command: 'developer-preflight' }] }
  const planned = planHookRemoval(JSON.stringify({
    permissions: { allow: ['Read'] },
    hooks: {
      UserPromptSubmit: [retired('work')],
      PreToolUse: [mine, retired('work'), retired('guards')],
      Stop: [retired('work'), retired('quality-ratchet'), retired('work')],
      SessionStart: [retired('guards'), retired('personal')]
    }
  }))
  assert.equal(planned.changed, true)
  assert.deepEqual(JSON.parse(planned.content), {
    permissions: { allow: ['Read'] },
    hooks: { PreToolUse: [mine], SessionStart: [retired('personal')] }
  })
  for (const untouched of ['', '{ malformed', JSON.stringify({ hooks: { Stop: [mine] } })]) {
    assert.deepEqual(planHookRemoval(untouched), { changed: false, content: untouched })
  }
  assert.throws(() => planHookRemoval('{ --agent-os-hook=work'), /no files were changed/)
})

for (const packages of [undefined, ['agent-os-core', 'agent-os-dev'], ['agent-os-work']]) {
  test('update replaces an earlier install and its hooks: ' + (packages?.join() || 'schema 1'), async () => {
    const homeDir = temporaryRoot()
    const skills = path.join(homeDir, '.claude', 'skills')
    const settings = path.join(homeDir, '.claude', 'settings.json')
    for (const name of ['work', 'mine']) {
      fs.mkdirSync(path.join(skills, name), { recursive: true })
      fs.writeFileSync(path.join(skills, name, 'SKILL.md'), name)
    }
    fs.writeFileSync(path.join(skills, INSTALL_MANIFEST),
      JSON.stringify({ schemaVersion: packages ? 2 : 1, package: PACKAGE_NAME, version: '0.21.0', skills: ['work'], packages }))
    fs.writeFileSync(settings, JSON.stringify({ theme: 'dark', hooks: { Stop: [retired('work')] } }))
    assert.equal((await runDoctor(homeDir, homeDir)).code, 1)
    await run(['update', '--platform', 'claude', '--yes'], { output: silentOutput(), input: {}, homeDir, cwd: homeDir })
    assert.equal(fs.existsSync(path.join(skills, 'work')), false)
    assert.equal(fs.existsSync(path.join(skills, 'mine', 'SKILL.md')), true)
    assert.deepEqual(JSON.parse(fs.readFileSync(settings, 'utf8')), { theme: 'dark' })
    const result = await runDoctor(homeDir, homeDir)
    assert.equal(result.code, 0, result.text)
  })
}

test('all installs three hosts, and a project install shares one folder between Codex and Antigravity', async () => {
  const homeDir = temporaryRoot()
  const cwd = path.join(homeDir, 'project')
  const install = (...args) => run(['install', '--platform', 'all', '--yes', ...args], { output: silentOutput(), input: {}, homeDir, cwd })
  await install()
  for (const root of [['.claude'], ['.codex'], ['.gemini', 'config']]) {
    assert.ok(fs.existsSync(path.join(homeDir, ...root, 'skills', 'find-recurring-bugs', 'scripts', 'history.mjs')))
    assert.equal(fs.existsSync(path.join(homeDir, ...root, 'skills', 'find-recurring-bugs', 'scripts', 'history.test.mjs')), false)
  }
  assert.match(fs.readFileSync(path.join(homeDir, '.gemini', 'config', 'AGENTS.md'), 'utf8'), /BEGIN AGENT OS/)
  assert.equal((await runDoctor(homeDir, cwd)).code, 0)
  await install('--scope', 'project', '--no-policy')
  assert.ok(fs.existsSync(path.join(cwd, '.agents', 'skills', 'plan-change', 'SKILL.md')))
  await assert.rejects(install('--method', 'plugin'), /--method direct/)
})

test('Claude plugin update removes retired plugins only after the new one is installed', async () => {
  const calls = []
  await executeInstall({ command: 'update', platform: 'claude', method: 'plugin', scope: 'user', policy: false }, {
    output: silentOutput(), exists: () => true,
    execute: (_, args) => { calls.push(args.join(' ')); return { status: 0, stdout: '[]', stderr: '' } }
  })
  const installed = calls.indexOf('plugin install agent-os@agent-os-marketplace --scope user')
  for (const name of ['agent-os-work', 'agent-os-dev', 'agent-os-core']) {
    assert.ok(calls.indexOf('plugin uninstall ' + name + '@agent-os-marketplace --scope user') > installed)
  }
  assert.equal(calls.includes('plugin uninstall agent-os@agent-os-marketplace --scope user'), false)
})

test('an update warns before it removes safeguards, and a refusal changes nothing', async () => {
  const homeDir = temporaryRoot()
  const settings = path.join(homeDir, '.claude', 'settings.json')
  const before = JSON.stringify({ hooks: { PreToolUse: [retired('guards')] } })
  fs.mkdirSync(path.dirname(settings), { recursive: true })
  fs.writeFileSync(settings, before)
  const options = { command: 'update', platform: 'claude', method: 'direct', scope: 'user', policy: false }
  const attempt = async (answer, extra) => {
    const input = Object.assign(new PassThrough(), { isTTY: true })
    const output = Object.assign(new PassThrough(), { isTTY: true })
    let text = ''
    output.on('data', chunk => { text += chunk })
    input.end(answer + '\n')
    try { await executeInstall({ ...options, ...extra }, { input, output, homeDir, cwd: homeDir }) } catch (error) { text += error.message }
    return text
  }
  const refused = await attempt('')
  assert.ok(refused.includes(SAFEGUARD_WARNING))
  assert.match(refused, /Stopped before any files were changed/)
  assert.equal(fs.readFileSync(settings, 'utf8'), before)
  assert.equal(fs.existsSync(path.join(homeDir, '.claude', 'skills')), false)
  const accepted = await attempt('', { yes: true })
  assert.ok(accepted.indexOf(SAFEGUARD_WARNING) < accepted.indexOf('Updating'))
  assert.equal(JSON.parse(fs.readFileSync(settings, 'utf8')).hooks, undefined)
  assert.equal((await attempt('')).includes(SAFEGUARD_WARNING), false)
})

test('only the exact legacy command is removed, also inside a shared group', () => {
  const windows = '"C:\\Program Files\\nodejs\\node.exe" "C:\\Users\\me\\.codex\\skills\\work\\scripts\\gate.mjs" hook --agent-os-hook=work'
  const mine = [
    retired('work-custom').hooks[0].command,
    'node my-gate.mjs --agent-os-hook=work',
    retired('work').hooks[0].command + ' && notify',
    'echo "--agent-os-hook=work"'
  ].map(command => ({ type: 'command', command }))
  const planned = planHookRemoval(JSON.stringify({ hooks: { Stop: [
    { hooks: [mine[0], retired('work').hooks[0], ...mine.slice(1), { type: 'command', command: windows }] }
  ] } }))
  assert.deepEqual(JSON.parse(planned.content), { hooks: { Stop: [{ hooks: mine }] } })
  assert.deepEqual(planHookRemoval(planned.content), { changed: false, content: planned.content })
})

test('an Antigravity project install also clears the Codex hooks that share its folder', async () => {
  const cwd = temporaryRoot()
  const skills = path.join(cwd, '.agents', 'skills')
  const runner = path.join(skills, 'work', 'scripts', 'gate.mjs')
  const hooks = path.join(cwd, '.codex', 'hooks.json')
  const legacy = { type: 'command', command: `"${process.execPath}" "${runner}" hook --agent-os-hook=work` }
  const mine = { type: 'command', command: 'developer-stop' }
  fs.mkdirSync(path.dirname(runner), { recursive: true })
  fs.writeFileSync(runner, '')
  fs.writeFileSync(path.join(skills, 'work', 'SKILL.md'), 'old')
  fs.writeFileSync(path.join(skills, INSTALL_MANIFEST),
    JSON.stringify({ schemaVersion: 2, package: PACKAGE_NAME, version: '0.21.0', skills: ['work'], packages: ['agent-os-work'] }))
  fs.mkdirSync(path.dirname(hooks))
  fs.writeFileSync(hooks, JSON.stringify({ hooks: { UserPromptSubmit: [{ hooks: [legacy] }], Stop: [{ hooks: [mine, legacy] }] } }))
  const options = { command: 'install', platform: 'antigravity', method: 'direct', scope: 'project', policy: false }
  assert.ok(buildPlan(options, { homeDir: cwd, cwd }).some(step => step.args[0] === hooks))
  const install = (answer, fsImpl = fs) => {
    const input = Object.assign(new PassThrough(), { isTTY: true })
    input.end(answer + '\n')
    const output = Object.assign(new PassThrough(), { isTTY: true })
    output.resume()
    return executeInstall(options, { input, output, homeDir: cwd, cwd, fsImpl })
  }

  const before = snapshotTree(cwd)
  await assert.rejects(install('n'), /Stopped before any files were changed/)
  assert.deepEqual(snapshotTree(cwd), before)

  const failing = Object.create(fs)
  failing.writeFileSync = (target, ...args) => {
    if (path.basename(target).startsWith('.hooks.json.agent-os-')) throw new Error('injected failure')
    return fs.writeFileSync(target, ...args)
  }
  await assert.rejects(install('y', failing), /injected failure/)
  assert.deepEqual(snapshotTree(cwd), before)

  await install('y')
  assert.equal(fs.existsSync(runner), false)
  assert.ok(fs.existsSync(path.join(skills, 'build-or-fix', 'SKILL.md')))
  assert.deepEqual(JSON.parse(fs.readFileSync(hooks, 'utf8')), { hooks: { Stop: [{ hooks: [mine] }] } })
})
