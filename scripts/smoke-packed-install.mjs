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

function verifyInstall() {
  for (const host of ['.claude', '.codex', path.join('.gemini', 'config')]) {
    const skills = path.join(home, host, 'skills')
    const manifest = JSON.parse(fs.readFileSync(path.join(skills, '.agent-os-install.json'), 'utf8'))
    if (manifest.version !== packageJson.version || manifest.packages?.join() !== 'agent-os' ||
        !fs.existsSync(path.join(skills, 'unrelated', 'SKILL.md')) ||
        manifest.skills.some((name) => !fs.existsSync(path.join(skills, name, 'SKILL.md')))) {
      throw new Error(host + ' is missing skills or lost an unrelated one.')
    }
    if (['settings.json', 'hooks.json'].some((name) => fs.existsSync(path.join(home, host, name)))) {
      throw new Error(host + ' received a hook configuration.')
    }
    run(process.execPath, [path.join(skills, 'find-recurring-bugs', 'scripts', 'history.mjs')], { cwd: runRoot })
  }
}

fs.mkdirSync(packRoot, { recursive: true })
fs.mkdirSync(runRoot, { recursive: true })
for (const platformRoot of ['.claude', '.codex', path.join('.gemini', 'config')]) {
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
  const plugins = path.join(packageInstallRoot, 'node_modules', '@sockulags', 'agent-os', 'plugins')
  if (fs.readdirSync(plugins).join() !== 'agent-os') throw new Error('The tarball must ship only the agent-os plugin.')
  // The history script needs a repository to read.
  run('git', ['init', '-q'], { cwd: runRoot })
  run('git', ['-c', 'user.name=Smoke', '-c', 'user.email=smoke@example.com', 'commit', '-q', '--allow-empty', '-m', 'Start'], { cwd: runRoot })
  for (const command of ['install', 'update']) {
    run(process.execPath, [packedCli, command, '--platform', 'all', '--yes'], {
      cwd: runRoot, env: isolatedEnvironment
    })
    verifyInstall()
  }

  run(process.execPath, [packedCli, 'doctor', '--offline'], { cwd: runRoot, env: isolatedEnvironment })
  console.log(`Packed ${packageJson.name}@${packageJson.version} install and update smoke test passed.`)
} finally {
  fs.rmSync(temporaryRoot, { recursive: true, force: true })
}
