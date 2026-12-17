// Read-only inspection of direct installations, plugin caches, policy and hooks.

import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { planPolicyUpdate, policyBlockVersion } from './policy.mjs'

const INSTALL_MANIFEST = '.agent-os-install.json'
const WORK = 'agent-os-work'
const CORE = 'agent-os-core'
const DEV = 'agent-os-dev'
// Before the core/dev split, one plugin named agent-os carried every skill.
const LEGACY_PLUGIN = 'agent-os'
const PLUGINS = [WORK, CORE, DEV, LEGACY_PLUGIN]

export function compareVersions(left, right) {
  const parts = (value) => String(value).split(/[.+-]/).slice(0, 3).map((part) => Number.parseInt(part, 10) || 0)
  const [a, b] = [parts(left), parts(right)]
  for (let index = 0; index < 3; index += 1) {
    if (a[index] !== b[index]) return a[index] - b[index]
  }
  return 0
}

// absent: the path does not exist. invalid: it exists but is not a readable JSON file.
function readJson(file, fsImpl) {
  if (!fsImpl.existsSync(file)) return { state: 'absent' }
  try {
    return { state: 'ok', value: JSON.parse(fsImpl.readFileSync(file, 'utf8')) }
  } catch (error) {
    return { state: 'invalid', error: error.message }
  }
}

function readText(file, fsImpl) {
  if (!fsImpl.existsSync(file)) return { state: 'absent', text: '' }
  try {
    return { state: 'ok', text: fsImpl.readFileSync(file, 'utf8') }
  } catch (error) {
    return { state: 'invalid', error: error.message, text: '' }
  }
}

function directories(dir, fsImpl) {
  try {
    return fsImpl.readdirSync(dir, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name)
  } catch {
    return []
  }
}

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

function directRoots(homeDir, cwd) {
  return [
    { platform: 'claude', scope: 'user', root: path.join(homeDir, '.claude', 'skills'), hookPath: path.join(homeDir, '.claude', 'settings.json') },
    { platform: 'codex', scope: 'user', root: path.join(homeDir, '.codex', 'skills'), hookPath: path.join(homeDir, '.codex', 'hooks.json') },
    { platform: 'claude', scope: 'project', root: path.join(cwd, '.claude', 'skills'), hookPath: path.join(cwd, '.claude', 'settings.json') },
    { platform: 'codex', scope: 'project', root: path.join(cwd, '.agents', 'skills'), hookPath: path.join(cwd, '.codex', 'hooks.json') }
  ]
}

function checkDirectInstall(target, { version, packageName, packagedSkills, fsImpl, report }) {
  const manifestPath = path.join(target.root, INSTALL_MANIFEST)
  const read = readJson(manifestPath, fsImpl)
  if (read.state === 'absent') return false
  const label = `${target.platform} direct ${target.scope} (${target.root})`
  const manifest = read.value
  const packages = Array.isArray(manifest?.packages) && manifest.packages.length ? manifest.packages : [LEGACY_PLUGIN]
  const update = `npx ${packageName}@latest update --platform ${target.platform} --scope ${target.scope} --package work`
  if (read.state === 'invalid' || !isObject(manifest) || manifest.package !== packageName || !Array.isArray(manifest.skills)) {
    report('drift', label, `${manifestPath} is not a readable Agent OS install manifest, so update refuses to use it. ` +
      `Move it aside, then run: ${update}`)
    return { packages: [] }
  }
  if (packages.length !== 1 || packages[0] !== WORK) {
    report('warn', label, 'Classic installation preserved. To migrate run ' + update)
    return { packages }
  }
  if (manifest.version === version) report('ok', label, `version ${version}`)
  else report('drift', label, `installed ${manifest.version ?? 'unknown'}, this CLI is ${version}. Run: ${update}`)

  const retired = manifest.skills.filter((name) => typeof name === 'string' && !packagedSkills.includes(name) &&
    fsImpl.existsSync(path.join(target.root, name, 'SKILL.md')))
  if (retired.length) report('drift', label, `retired skills still installed: ${retired.join(', ')}. Run: ${update}`)
  const missing = packagedSkills.filter((name) => !fsImpl.existsSync(path.join(target.root, name, 'SKILL.md')))
  if (missing.length) report('drift', label, `skills missing: ${missing.join(', ')}. Run: ${update}`)

  const runner = path.join(target.root, 'work', 'scripts', 'gate.mjs')
  const config = readJson(target.hookPath, fsImpl)
  const missingHooks = ['UserPromptSubmit', 'PreToolUse', 'Stop'].filter((event) => {
    const groups = config.value?.hooks?.[event]
    const hooks = Array.isArray(groups) ? groups.flatMap((group) => group?.hooks ?? []) : []
    const managed = hooks.filter((hook) => hook?.type === 'command' && typeof hook.command === 'string' && hook.command.includes('--agent-os-hook=work'))
    return managed.length !== 1 || !managed[0].command.includes(runner)
  })
  if (!fsImpl.existsSync(runner)) report('drift', label, `Work runner missing. Run: ${update}`)
  if (config.state === 'invalid') report('warn', label, `cannot read ${target.hookPath}: ${config.error}`)
  if (missingHooks.length) report('drift', label, `Check Work hooks for ${missingHooks.join(', ')} in ${target.hookPath}. Run: ${update}`)
  else if (target.platform === 'codex') report('info', label, 'Trust changed Work hooks in /hooks.')
  return { packages }
}

function localMarketplaceVersion(homeDir, marketplace, name, fsImpl) {
  const known = readJson(path.join(homeDir, '.claude', 'plugins', 'known_marketplaces.json'), fsImpl)
  const entry = known.state === 'ok' && isObject(known.value) ? known.value[marketplace] : null
  if (!isObject(entry) || !isObject(entry.source) || entry.source.source !== 'directory') return null
  const location = typeof entry.installLocation === 'string' ? entry.installLocation : entry.source.path
  if (typeof location !== 'string') return null
  for (const root of [path.join(location, 'plugins', name), location]) {
    const manifest = readJson(path.join(root, '.claude-plugin', 'plugin.json'), fsImpl)
    if (manifest.state === 'ok' && isObject(manifest.value) && manifest.value.name === name &&
        typeof manifest.value.version === 'string') {
      return { location: root, version: manifest.value.version }
    }
  }
  return null
}

function checkClaudePlugin(homeDir, { version, fsImpl, report }) {
  const file = path.join(homeDir, '.claude', 'plugins', 'installed_plugins.json')
  const installed = readJson(file, fsImpl)
  if (installed.state === 'absent') return { keys: [], unknown: false }
  if (installed.state === 'invalid' || !isObject(installed.value)) {
    report('warn', 'claude plugins', `cannot read ${file}; plugin installs were not checked.`)
    return { keys: [], unknown: true }
  }
  const plugins = isObject(installed.value.plugins) ? installed.value.plugins : {}
  const keys = new Set()
  const names = new Set()
  for (const [key, installs] of Object.entries(plugins)) {
    const separator = key.indexOf('@')
    const name = separator > 0 ? key.slice(0, separator) : key
    if (!PLUGINS.includes(name)) continue
    const marketplace = key.slice(name.length + 1)
    const local = localMarketplaceVersion(homeDir, marketplace, name, fsImpl)
    for (const install of (Array.isArray(installs) ? installs : []).filter(isObject)) {
      keys.add(key)
      names.add(name)
      const scope = typeof install.scope === 'string' ? install.scope : 'user'
      const label = `claude plugin ${key} (${scope})`
      const scopeFlag = scope === 'user' ? '' : ` --scope ${scope}`
      if (name !== WORK) {
        report('warn', label, 'Classic plugin. To migrate run npx @sockulags/agent-os@latest update --platform claude --method plugin --package work' + scopeFlag)
        continue
      }
      const current = local ? local.version : install.version
      const source = local ? `loaded in place from ${local.location}, version` : 'version'
      if (current === version) report('ok', label, `${source} ${version}`)
      else if (local) report('drift', label, `${source} ${current ?? 'unknown'}, this CLI is ${version}. Pull the latest release into ${local.location}, then run /reload-plugins.`)
      else {
        report('drift', label, `recorded version ${install.version ?? 'unknown'}, this CLI is ${version}. ` +
          `Run: claude plugin marketplace update ${marketplace} && claude plugin update ${key}${scopeFlag}`)
      }
    }
  }
  return { keys: [...keys], names: [...names], unknown: false }
}

function checkCodexPlugin(homeDir, { version, fsImpl, report }) {
  const cache = path.join(homeDir, '.codex', 'plugins', 'cache')
  const names = new Set()
  for (const marketplace of directories(cache, fsImpl)) {
    for (const name of PLUGINS) {
      for (const installed of directories(path.join(cache, marketplace, name), fsImpl)) {
        names.add(name)
        const label = `codex plugin ${name}@${marketplace}`
        if (name !== WORK) {
          report('warn', label, 'Classic plugin cache. Check /plugins and migrate with --method plugin --package work.')
        } else if (installed === version || installed === 'local') report('ok', label, `version ${installed}`)
        else report('drift', label, `cached version ${installed}, this CLI is ${version}. Run: codex plugin marketplace upgrade ${marketplace}, then reinstall the plugin.`)
      }
    }
  }
  return [...names]
}

function policyFix(platform, { packageName, direct, plugin, unknown }) {
  if (unknown && !direct) return 'check the plugin record before updating policy'
  return `npx ${packageName}@latest update --platform ${platform}${plugin && !direct ? ' --method plugin' : ''} --package work --policy`
}

function checkPolicy(homeDir, { version, packageName, policy, installed, fsImpl, report }) {
  for (const [platform, segments] of [['claude', ['.claude', 'CLAUDE.md']], ['codex', ['.codex', 'AGENTS.md']]]) {
    if (!fsImpl.existsSync(path.join(homeDir, segments[0]))) continue
    const target = path.join(homeDir, ...segments)
    const label = `${platform} global policy (${target})`
    if (installed[platform].classic && !installed[platform].work) continue
    const fix = policyFix(platform, { packageName, ...installed[platform] })
    const expected = policy
    const read = readText(target, fsImpl)
    if (read.state === 'invalid') {
      report('warn', label, `cannot read the file: ${read.error}`)
      continue
    }
    let plan
    try {
      plan = planPolicyUpdate(read.text, expected, version)
    } catch (error) {
      report('drift', label, `${error.message} Fix the markers by hand, then: ${fix}`)
      continue
    }
    if (plan.status === 'ADDED') report('warn', label, `no Agent OS block. To add it: ${fix}`)
    else if (plan.changed) {
      const block = policyBlockVersion(read.text)
      report('drift', label, `${block ? `block is version ${block}` : 'block has no version line, so an older installer wrote it'} ` +
        `and differs from this CLI's ${version}. To update it: ${fix}`)
    } else report('ok', label, `version ${version}`)
  }
}

export function latestPublishedVersion(packageName, { spawn = spawnSync } = {}) {
  if (!/^@?[a-z0-9][a-z0-9._/-]*$/.test(packageName)) return null
  // npm is a .cmd shim on Windows, which needs a shell; one fixed command string avoids argument joining.
  let result
  try {
    result = spawn(`npm view ${packageName} version`, {
      encoding: 'utf8', timeout: 15000, stdio: ['ignore', 'pipe', 'pipe'], shell: true
    })
  } catch {
    return null
  }
  const value = result?.status === 0 ? String(result.stdout ?? '').trim() : ''
  return /^[0-9][0-9A-Za-z.+-]*$/.test(value) ? value : null
}

export function collectDoctorReport({
  version, packageName, packagedSkills, policy, homeDir = os.homedir(), cwd = process.cwd(),
  fsImpl = fs, latest = null
}) {
  const entries = []
  const report = (level, area, message) => entries.push({ level, area, message })

  if (!latest) report('info', 'installer', `version ${version}; the latest published version was not checked`)
  else if (compareVersions(latest, version) > 0) {
    report('warn', 'installer', `this CLI is ${version}, the latest published version is ${latest}. Run: npx ${packageName}@latest doctor`)
  } else if (compareVersions(latest, version) < 0) {
    report('info', 'installer', `this CLI is ${version}, newer than the published ${latest}`)
  } else report('ok', 'installer', `version ${version} is the latest published version`)

  const host = () => ({ direct: false, plugin: false, work: false, classic: false })
  const installed = { claude: host(), codex: host() }
  const mark = (platform, packages) => {
    if (packages.includes(WORK)) installed[platform].work = true
    if (packages.some(name => name !== WORK)) installed[platform].classic = true
  }
  for (const target of directRoots(homeDir, cwd)) {
    const direct = checkDirectInstall(target, { version, packageName, packagedSkills, fsImpl, report })
    if (direct) {
      installed[target.platform].direct = true
      mark(target.platform, direct.packages)
    }
  }
  const claudePlugin = checkClaudePlugin(homeDir, { version, fsImpl, report })
  installed.claude.plugin = claudePlugin.keys.length > 0
  installed.claude.unknown = claudePlugin.unknown
  mark('claude', claudePlugin.names ?? [])
  const codexPlugins = checkCodexPlugin(homeDir, { version, fsImpl, report })
  installed.codex.plugin = codexPlugins.length > 0
  mark('codex', codexPlugins)

  for (const [platform, state] of Object.entries(installed)) {
    if (state.work && state.classic) {
      report('warn', platform, 'Work and Classic are both present. Keep one workflow to avoid overlapping instructions and hooks.')
    }
  }
  if (installed.claude.direct && installed.claude.plugin) {
    const uninstall = claudePlugin.keys.map((key) => `claude plugin uninstall ${key}`).join(' and ')
    report('warn', 'claude', 'both the plugin and a direct install are present, so every skill appears twice (/agent-os-work:<skill> and /<skill>). ' +
      `Keep one: ${uninstall}, or delete the directories listed in the direct install manifest.`)
  }
  if (installed.codex.direct && installed.codex.plugin) {
    report('warn', 'codex', 'both the plugin and a direct install are present, so Codex lists every skill twice. ' +
      'Keep one: uninstall the plugin in /plugins, or delete the directories listed in the direct install manifest.')
  }
  const agentsRoot = path.join(homeDir, '.agents', 'skills')
  const strays = packagedSkills.filter((name) => fsImpl.existsSync(path.join(agentsRoot, name, 'SKILL.md')))
  if (strays.length) {
    report('warn', `codex ${agentsRoot}`, `Agent OS skills outside the managed install: ${strays.join(', ')}. ` +
      `Codex may list them next to the managed copies. Delete these directories from ${agentsRoot} if you did not install them on purpose.`)
  }
  if (!Object.values(installed).some((host) => host.direct || host.plugin || host.unknown)) {
    report('warn', 'install', `no Agent OS installation found. Run: npx ${packageName}@latest install`)
  }

  checkPolicy(homeDir, { version, packageName, policy, installed, fsImpl, report })
  return { entries, drift: entries.some((entry) => entry.level === 'drift') }
}

export function formatDoctorReport({ entries, drift }) {
  const lines = entries.map((entry) => `${entry.level.toUpperCase().padEnd(6)}${entry.area}: ${entry.message}`)
  lines.push(drift
    ? 'Agent OS installations differ from this CLI. Follow the listed fixes, then start a new host session.'
    : 'No version drift found.')
  return lines.join('\n') + '\n'
}
