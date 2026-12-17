#!/usr/bin/env node

import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-os-pack-smoke-'))
const home = path.join(temporaryRoot, 'home')
const runRoot = path.join(temporaryRoot, 'run')
const packRoot = path.join(temporaryRoot, 'pack')
const packageInstallRoot = path.join(temporaryRoot, 'package-install')

function runResult(command, args, options = {}) {
  const usesWindowsShim = process.platform === 'win32' && command === 'npm'
  return spawnSync(command, args, {
    cwd: options.cwd || root,
    env: options.env || process.env,
    encoding: 'utf8',
    input: options.input,
    stdio: options.capture === false ? 'inherit' : 'pipe',
    shell: usesWindowsShim,
    windowsVerbatimArguments: options.windowsVerbatimArguments
  })
}

function run(command, args, options = {}) {
  const result = runResult(command, args, options)
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed (${result.status}):\n` +
      (result.error?.message || result.stderr || result.stdout || 'no process output'))
  }
  return (result.stdout || '').trim()
}

function verifyWork(environment) {
  for (const host of ['.claude', '.codex']) {
    const skills = path.join(home, host, 'skills')
    const manifest = JSON.parse(fs.readFileSync(path.join(skills, '.agent-os-install.json'), 'utf8'))
    const runner = path.join(skills, 'work', 'scripts', 'gate.mjs')
    const config = path.join(home, host, host === '.claude' ? 'settings.json' : 'hooks.json')
    const { hooks } = JSON.parse(fs.readFileSync(config, 'utf8'))
    if (manifest.version !== packageJson.version || manifest.packages?.join() !== 'agent-os-work' ||
        !fs.existsSync(path.join(skills, 'unrelated', 'SKILL.md')) || fs.existsSync(path.join(skills, 'plan-work'))) {
      throw new Error(host + ' failed to install only Work alongside existing skills.')
    }
    for (const event of ['UserPromptSubmit', 'PreToolUse', 'Stop']) {
      const entries = hooks[event].flatMap(group => group.hooks).filter(entry => entry.command.includes('--agent-os-hook=work'))
      if (entries.length !== 1 || !entries[0].command.includes(runner)) throw new Error(host + ' missing ' + event)
    }
    const prompt = text => JSON.parse(run(process.execPath, [runner, 'hook', '--agent-os-hook=work'], {
      env: environment, cwd: runRoot,
      input: JSON.stringify({
        hook_event_name: 'UserPromptSubmit', cwd: runRoot, session_id: host.slice(1) + '-' + text.length,
        ...(host === '.codex' ? { turn_id: 'pack' } : {}), prompt: text
      })
    }) || '{}')
    if (Object.keys(prompt('ordinary question')).length ||
        !prompt(host === '.codex' ? '$work explain the app' : '/work explain the app')
          .hookSpecificOutput?.additionalContext?.includes('A run is open')) {
      throw new Error(host + ' packed Work activation failed.')
    }
    run(process.execPath, [path.join(skills, 'work', 'scripts', 'check-guide.mjs'), '--list'], {
      cwd: runRoot, env: environment
    })
  }
}

fs.mkdirSync(packRoot, { recursive: true })
fs.mkdirSync(runRoot, { recursive: true })
for (const platformRoot of ['.claude', '.codex']) {
  const unrelatedRoot = path.join(home, platformRoot, 'skills', 'unrelated')
  fs.mkdirSync(unrelatedRoot, { recursive: true })
  fs.writeFileSync(path.join(unrelatedRoot, 'SKILL.md'), '# Unrelated\n')
}

try {
  const tarballName = run('npm', ['pack', '--silent', '--pack-destination', packRoot])
  const tarball = path.join(packRoot, tarballName)
  const isolatedEnvironment = { ...process.env, HOME: home, USERPROFILE: home }
  run('npm', [
    'install', '--prefix', packageInstallRoot, '--ignore-scripts', '--no-audit', '--no-fund', tarball
  ])
  const packedCli = path.join(
    packageInstallRoot, 'node_modules', '@sockulags', 'agent-os', 'cli', 'index.mjs'
  )
  const packedRoot = path.dirname(path.dirname(packedCli))
  const plugin = path.join(packedRoot, 'plugins', 'agent-os-work')
  if (fs.readdirSync(path.dirname(plugin)).join() !== 'agent-os-work' ||
      !fs.existsSync(path.join(plugin, 'scripts', 'review.mjs'))) {
    throw new Error('The tarball must ship only Work and its runtime.')
  }
  const hooks = JSON.parse(fs.readFileSync(path.join(plugin, 'hooks', 'hooks.json'), 'utf8')).hooks
  for (const event of ['UserPromptSubmit', 'PreToolUse', 'Stop']) {
    const entry = hooks[event][0].hooks[0]
    const decoded = Buffer.from(entry.commandWindows.split(' ').pop(), 'base64').toString('utf16le')
    if (!entry.command.includes('${CLAUDE_PLUGIN_ROOT}/scripts/gate.mjs') ||
        !decoded.includes("Join-Path $env:PLUGIN_ROOT 'scripts\\gate.mjs'")) {
      throw new Error(event + ' has no portable runner.')
    }
  }
  const workEnvironment = {
    ...isolatedEnvironment,
    AGENT_OS_BETA_STATE: path.join(temporaryRoot, 'state'),
    AGENT_OS_BETA_LOG: path.join(temporaryRoot, 'runs.jsonl')
  }
  for (const command of ['install', 'update']) {
    run(process.execPath, [packedCli, command, '--platform', 'both', '--yes'], {
      cwd: runRoot, env: workEnvironment
    })
    verifyWork(workEnvironment)
  }

  run(process.execPath, [packedCli, 'doctor', '--offline'], { cwd: runRoot, env: workEnvironment })
  const stale = runResult(process.execPath, [packedCli, 'update', '--platform', 'both', '--package', 'all', '--yes'], {
    cwd: runRoot, env: workEnvironment
  })
  if (stale.status === 0 || !stale.stderr.includes('--package work')) throw new Error('Retired option accepted.')
  verifyWork(workEnvironment)

  console.log(`Packed ${packageJson.name}@${packageJson.version} install and update smoke test passed.`)
} finally {
  fs.rmSync(temporaryRoot, { recursive: true, force: true })
}
