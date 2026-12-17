#!/usr/bin/env node

import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath, pathToFileURL } from 'node:url'

// About 4,500 tokens at four characters per token.
const SKILL_COMPACTION_CHARS = 18000

const scriptDir = path.dirname(fileURLToPath(import.meta.url))

function read(file) {
  return fs.readFileSync(file, 'utf8')
}

function json(file, diagnostics, code) {
  try {
    return JSON.parse(read(file))
  } catch (error) {
    diagnostics.push({ code, message: `${path.basename(file)}: ${error.message}` })
    return null
  }
}

function filesUnder(root, predicate = () => true) {
  if (!fs.existsSync(root)) return []
  return fs.readdirSync(root, { withFileTypes: true }).flatMap((entry) => {
    const target = path.join(root, entry.name)
    if (entry.isDirectory() && ['.git', 'node_modules', 'cache', 'dist'].includes(entry.name)) return []
    return entry.isDirectory() ? filesUnder(target, predicate) : predicate(target) ? [target] : []
  })
}

function frontmatter(content) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/)
  if (!match) return null
  const values = {}
  for (const line of match[1].split(/\r?\n/)) {
    const separator = line.indexOf(':')
    if (separator > 0) values[line.slice(0, separator).trim()] = line.slice(separator + 1).trim()
  }
  return values
}

function sortedEqual(left, right) {
  return JSON.stringify([...left].sort()) === JSON.stringify([...right].sort())
}

function stripFencedCode(content) {
  return content.replace(/```[\s\S]*?```/g, '')
}

function linkExists(source, rawTarget, root) {
  const target = rawTarget.split('#')[0].split('?')[0]
  if (!target || /^(https?:|mailto:|tel:)/.test(target)) return true

  let resolved
  if (target.startsWith('/')) {
    resolved = target === '/logo.svg'
      ? path.join(root, 'docs-site/public/logo.svg')
      : path.join(root, 'docs-site', target.slice(1))
  } else {
    resolved = path.resolve(path.dirname(source), decodeURIComponent(target))
  }

  const candidates = [
    resolved,
    `${resolved}.md`,
    path.join(resolved, 'index.md')
  ]
  return candidates.some((candidate) => fs.existsSync(candidate))
}

function checkContains(diagnostics, file, required, code) {
  const content = read(file)
  for (const token of required) {
    if (!content.includes(token)) {
      diagnostics.push({ code, message: `${path.relative(path.dirname(scriptDir), file)} missing ${JSON.stringify(token)}` })
    }
  }
}

function extractBalancedBody(source, marker) {
  const markerStart = source.indexOf(marker)
  if (markerStart < 0) return ''
  const openBrace = source.indexOf('{', markerStart + marker.length)
  if (openBrace < 0) return ''

  let depth = 1
  let state = 'code'
  let escaped = false
  for (let index = openBrace + 1; index < source.length; index += 1) {
    const current = source[index]
    const next = source[index + 1]
    if (state === 'line-comment') {
      if (current === '\n') state = 'code'
      continue
    }
    if (state === 'block-comment') {
      if (current === '*' && next === '/') {
        state = 'code'
        index += 1
      }
      continue
    }
    if (state !== 'code') {
      if (escaped) {
        escaped = false
      } else if (current === '\\') {
        escaped = true
      } else if ((state === 'single-quote' && current === "'") ||
                 (state === 'double-quote' && current === '"') ||
                 (state === 'template' && current === '`')) {
        state = 'code'
      }
      continue
    }
    if (current === '/' && next === '/') {
      state = 'line-comment'
      index += 1
    } else if (current === '/' && next === '*') {
      state = 'block-comment'
      index += 1
    } else if (current === "'") {
      state = 'single-quote'
    } else if (current === '"') {
      state = 'double-quote'
    } else if (current === '`') {
      state = 'template'
    } else if (current === '{') {
      depth += 1
    } else if (current === '}') {
      depth -= 1
      if (depth === 0) return source.slice(openBrace + 1, index)
    }
  }
  return ''
}

function skillTable(content) {
  const rows = new Map()
  const pattern = /^\| (?:\[`([^`]+)`\]\([^)]*\)|`([^`]+)`) \| (workflow|discipline|meta) \| (manual|automatic) \| ([^|]+?) \|$/gm
  for (const match of content.matchAll(pattern)) {
    rows.set(match[1] ?? match[2], {
      bucket: match[3],
      invocation: match[4],
      summary: match[5].trim()
    })
  }
  return rows
}

export function validate(root = path.resolve(scriptDir, '..')) {
  const diagnostics = []
  const fail = (code, message) => diagnostics.push({ code, message })
  const docsSkillsRoot = path.join(root, 'docs-site/skills')
  // Each package is a self-contained plugin root; a skill lives in exactly one of them.
  const packageRoots = {
    'agent-os-work': path.join(root, 'plugins/agent-os-work'),
    'agent-os-core': path.join(root, 'plugins/agent-os-core'),
    'agent-os-dev': path.join(root, 'plugins/agent-os-dev')
  }
  const skillDirs = new Map()
  for (const [packageName, pluginRoot] of Object.entries(packageRoots)) {
    const packageSkills = path.join(pluginRoot, 'skills')
    if (!fs.existsSync(packageSkills)) {
      fail('PACKAGE_MISSING', `${packageName}: plugins/${packageName}/skills is required.`)
      continue
    }
    for (const entry of fs.readdirSync(packageSkills, { withFileTypes: true })) {
      if (!entry.isDirectory() || !fs.existsSync(path.join(packageSkills, entry.name, 'SKILL.md'))) continue
      if (skillDirs.has(entry.name)) fail('SKILL_DUPLICATE', `${entry.name}: a skill may live in only one package.`)
      skillDirs.set(entry.name, { dir: path.join(packageSkills, entry.name), packageName, pluginRoot })
    }
  }
  const skillNames = [...skillDirs.keys()].sort()
  const docsSkillNames = fs.existsSync(docsSkillsRoot)
    ? fs.readdirSync(docsSkillsRoot)
      .filter((name) => name.endsWith('.md') && name !== 'index.md')
      .map((name) => name.slice(0, -3))
      .sort()
    : []
  const documentedSkills = new Map()

  const agentPolicyFile = path.join(root, 'AGENTS.md')
  const claudePolicyFile = path.join(root, 'CLAUDE.md')
  if (!fs.existsSync(agentPolicyFile) || !fs.existsSync(claudePolicyFile)) {
    fail('PROJECT_POLICY_MISSING', 'AGENTS.md and CLAUDE.md are required project-policy surfaces.')
  } else {
    const agentPolicy = read(agentPolicyFile).replace(/\r\n/g, '\n')
    const claudePolicy = read(claudePolicyFile).replace(/\r\n/g, '\n')
    if (agentPolicy !== claudePolicy) {
      fail('PROJECT_POLICY_PARITY', 'AGENTS.md and CLAUDE.md must remain identical.')
    }
    for (const token of [
      'Never run `npm publish` from a dirty worktree',
      'Create a GitHub tag and non-draft GitHub Release for every npm version',
      'node scripts/verify-release.mjs <version>',
      'A partial publication is not a completed'
    ]) {
      if (!agentPolicy.includes(token)) {
        fail('PROJECT_RELEASE_POLICY', `AGENTS.md missing ${JSON.stringify(token)}`)
      }
    }
  }

  const releaseVerifierFile = path.join(root, 'scripts/verify-release.mjs')
  if (!fs.existsSync(releaseVerifierFile)) {
    fail('RELEASE_VERIFY_SCRIPT', 'scripts/verify-release.mjs is required by the release policy.')
  } else {
    const releaseVerifier = read(releaseVerifierFile).replace(/\r\n/g, '\n')
    const publicInstall = extractBalancedBody(releaseVerifier, 'function checkPublicInstall()')
    const compact = (content) => content.replace(/\s+/g, ' ').trim()
    const compactPublicInstall = compact(publicInstall)
    const npmInstallArgs = publicInstall.match(/const npmInstallArgs\s*=\s*\[([\s\S]*?)\]/)?.[1] ?? ''
    const normalizedNpmInstallArgs = compact(npmInstallArgs).replace(/\s*,\s*/g, ', ')
    const installArgs = publicInstall.match(/const installArgs\s*=\s*\[([\s\S]*?)\]/)?.[1] ?? ''
    const compactInstallArgs = compact(installArgs)
    const declarationCount = (content, name) =>
      content.match(new RegExp(`\\b(?:const|let|var)\\s+${name}\\b`, 'g'))?.length ?? 0
    const hasPinnedPackageSpec = declarationCount(releaseVerifier, 'packageSpec') === 1 &&
      /\bconst packageSpec\s*=\s*`\$\{packageJson\.name\}@\$\{version\}`/.test(releaseVerifier)
    const hasTemporaryRoot = publicInstall.includes(
      "const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-os-release-'))"
    )
    const hasTemporaryHome = publicInstall.includes("const home = path.join(temporaryRoot, 'home')") &&
      publicInstall.includes('fs.mkdirSync(home, { recursive: true })')
    const hasTemporaryCwd = publicInstall.includes("const cwd = path.join(temporaryRoot, 'run')") &&
      publicInstall.includes('fs.mkdirSync(cwd, { recursive: true })')
    const hasTemporaryToolRoot = publicInstall.includes("const toolRoot = path.join(temporaryRoot, 'tool')") &&
      publicInstall.includes('fs.mkdirSync(toolRoot, { recursive: true })')
    const hasIsolatedEnvironment =
      /const isolatedEnvironment\s*=\s*\{\s*\.\.\.process\.env,\s*HOME:\s*home,\s*USERPROFILE:\s*home\s*\}/.test(
        publicInstall
      )
    const expectedNpmInstallArgs = [
      "'install'", 'packageSpec', "'--prefix'", 'toolRoot', "'--no-save'", "'--ignore-scripts'",
      "'--no-audit'", "'--no-fund'"
    ].join(', ')
    const hasNpmInstall = normalizedNpmInstallArgs === expectedNpmInstallArgs &&
      compactPublicInstall.includes("run('npm', npmInstallArgs, { cwd, env: isolatedEnvironment, capture: false })")
    const hasInstallArgs = [
      "'install'", "'--platform'", "'both'", "'--scope'", "'user'", "'--no-policy'", "'--yes'"
    ].every((token) => compactInstallArgs.includes(token))
    const hasInstalledCli = /const installedCli\s*=\s*path\.join\(\s*toolRoot,\s*'node_modules',\s*'@sockulags',\s*'agent-os',\s*'cli',\s*'index\.mjs'\s*\)/.test(
      publicInstall
    )
    const hasDirectCliInvocation = compactPublicInstall.includes(
      "run(process.execPath, [installedCli, ...installArgs], { cwd, env: isolatedEnvironment, capture: false })"
    )
    const hasSingleDeclarations = [
      'temporaryRoot', 'home', 'cwd', 'toolRoot', 'isolatedEnvironment', 'npmInstallArgs', 'installArgs',
      'installedCli'
    ].every((name) => declarationCount(publicInstall, name) === 1)
    const npmRunCalls = publicInstall.match(/\brun\(\s*['"]npm['"]\s*,/g) ?? []
    const directRunCalls = publicInstall.match(/\brun\(\s*process\.execPath\s*,/g) ?? []
    const hasNoLegacyInvocation = !/\brun\(\s*['"](?:npx|agent-os)['"]/.test(publicInstall) &&
      !compactPublicInstall.includes("'exec'")
    if (!hasPinnedPackageSpec || !hasTemporaryRoot || !hasTemporaryHome || !hasTemporaryCwd ||
        !hasTemporaryToolRoot || !hasIsolatedEnvironment || !hasNpmInstall || !hasInstalledCli ||
        !hasInstallArgs || !hasDirectCliInvocation || !hasSingleDeclarations || npmRunCalls.length !== 1 ||
        directRunCalls.length !== 1 || !hasNoLegacyInvocation) {
      fail('RELEASE_PUBLIC_INSTALL',
        'checkPublicInstall must install the pinned package into an isolated npm prefix and invoke its CLI through process.execPath.')
    }
  }

  if (!fs.existsSync(path.join(root, 'scripts/smoke-packed-install.mjs'))) {
    fail('RELEASE_PACK_SMOKE_SCRIPT', 'scripts/smoke-packed-install.mjs is required by the release policy.')
  }

  const publishWorkflowFile = path.join(root, '.github/workflows/publish.yml')
  if (!fs.existsSync(publishWorkflowFile)) {
    fail('RELEASE_PUBLISH_WORKFLOW', '.github/workflows/publish.yml is required by the release policy.')
  } else {
    const publishWorkflow = read(publishWorkflowFile)
    for (const token of [
      'types: [published]',
      'id-token: write',
      'environment: npm',
      'node scripts/smoke-packed-install.mjs',
      'npm publish --access public',
      'node scripts/verify-release.mjs'
    ]) {
      if (!publishWorkflow.includes(token)) {
        fail('RELEASE_PUBLISH_WORKFLOW', `publish.yml missing ${JSON.stringify(token)}`)
      }
    }
    if (/\b(?:NODE_AUTH_TOKEN|NPM_TOKEN)\b/.test(publishWorkflow)) {
      fail('RELEASE_PUBLISH_WORKFLOW', 'publish.yml must use OIDC instead of a long-lived npm token.')
    }
  }

  if (!skillNames.length) fail('SKILL_NONE', 'No skills found.')

  for (const name of skillNames) {
    const skillFile = path.join(skillDirs.get(name).dir, 'SKILL.md')
    const skillText = read(skillFile)
    const meta = frontmatter(skillText)
    if (!meta) {
      fail('SKILL_FRONTMATTER', `${name}: missing bounded frontmatter.`)
      continue
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name) || meta.name !== name) {
      fail('SKILL_NAME', `${name}: folder and frontmatter name must match kebab-case.`)
    }
    if (!meta.description) fail('SKILL_DESCRIPTION', `${name}: description is required.`)
    // An unquoted ": " or " #" turns a plain YAML scalar invalid, and hosts then drop the skill.
    if (/: | #/.test(meta.description ?? '') && !/^["']/.test(meta.description)) {
      fail('SKILL_DESCRIPTION_YAML', `${name}: an unquoted description must not contain ": " or " #".`)
    }
    // Claude Code re-attaches only the first 5,000 tokens of an invoked SKILL.md after compaction, and
    // files the skill told the model to read are not re-attached. Keep each contract inside that budget.
    if (skillText.length > SKILL_COMPACTION_CHARS) {
      fail('SKILL_SIZE', `${name}: SKILL.md has ${skillText.length} characters; keep it under ${SKILL_COMPACTION_CHARS} so it survives compaction.`)
    }

    const docFile = path.join(docsSkillsRoot, `${name}.md`)
    if (!fs.existsSync(docFile)) {
      fail('SKILL_DOC_MISSING', `${name}: docs-site/skills/${name}.md is required.`)
      continue
    }
    const docText = read(docFile)
    const docMeta = frontmatter(docText)
    const docBody = docText.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').trimStart()
    if (!docBody.startsWith(`# ${name}\n`) && !docBody.startsWith(`# ${name}\r\n`)) {
      fail('SKILL_DOC_HEADING', `${name}: documentation H1 must equal the skill name.`)
    }
    if (docMeta?.['skill-description'] !== meta.description) {
      fail('SKILL_DOC_DESCRIPTION', `${name}: skill-description must equal SKILL.md frontmatter description.`)
    }
    if (!docMeta?.summary) {
      fail('SKILL_DOC_SUMMARY', `${name}: documentation frontmatter summary is required.`)
    }
    const contract = docText.match(/\*\*Bucket:\*\*\s*(workflow|discipline|meta)\s*·\s*\*\*Invocation:\*\*\s*(manual|automatic)/)
    if (!contract) {
      fail('SKILL_DOC_CONTRACT', `${name}: documentation must declare Bucket and Invocation.`)
      continue
    }
    const [, bucket, invocation] = contract
    documentedSkills.set(name, { bucket, invocation, summary: docMeta?.summary })
    const expectedInvocation = bucket === 'discipline' || name === 'check-work'
      ? 'automatic'
      : 'manual'
    if (invocation !== expectedInvocation) {
      fail('SKILL_INVOCATION_CLASS', `${name}: ${bucket} must use ${expectedInvocation} invocation.`)
    }

    const claudeManual = meta['disable-model-invocation'] === 'true'
    const codexGate = path.join(skillDirs.get(name).dir, 'agents/openai.yaml')
    const normalizedCodexGate = fs.existsSync(codexGate)
      ? read(codexGate).replace(/\r\n/g, '\n').trim()
      : ''
    const codexManual = normalizedCodexGate === 'policy:\n  allow_implicit_invocation: false'
    if (invocation === 'manual' && (!claudeManual || !codexManual)) {
      fail('SKILL_MANUAL_GATE', `${name}: both Claude and Codex manual invocation gates are required.`)
    }
    const hasClaudeInvocationGate = Object.hasOwn(meta, 'disable-model-invocation')
    if (invocation === 'automatic' && (hasClaudeInvocationGate || fs.existsSync(codexGate))) {
      fail('SKILL_AUTOMATIC_GATE', `${name}: automatic skills must not carry manual invocation gates.`)
    }
  }

  if (!sortedEqual(skillNames, docsSkillNames)) {
    fail('SKILL_DOC_PARITY', `Skill sources and documentation pages differ: skills=${skillNames.join(',')} docs=${docsSkillNames.join(',')}.`)
  }

  for (const [surface, rows] of [
    ['README.md', skillTable(read(path.join(root, 'README.md')))],
    ['docs-site/skills/index.md', skillTable(read(path.join(root, 'docs-site/skills/index.md')))]
  ]) {
    if (!sortedEqual(skillNames, [...rows.keys()])) {
      fail('SKILL_OVERVIEW_PARITY', `${surface}: skill table differs from distributed skills.`)
      continue
    }
    for (const name of skillNames) {
      const row = rows.get(name)
      const contract = documentedSkills.get(name)
      if (!contract || row.bucket !== contract.bucket || row.invocation !== contract.invocation ||
          row.summary !== contract.summary) {
        fail('SKILL_OVERVIEW_DRIFT', `${surface}: ${name} disagrees with its documentation contract.`)
      }
    }
  }

  const npmManifest = json(path.join(root, 'package.json'), diagnostics, 'MANIFEST_NPM_JSON')
  let claudeManifest = null
  for (const [packageName, pluginRoot] of Object.entries(packageRoots)) {
    const relative = path.relative(root, pluginRoot).split(path.sep).join('/')
    const claude = json(path.join(pluginRoot, '.claude-plugin/plugin.json'), diagnostics, 'MANIFEST_CLAUDE_JSON')
    const codex = json(path.join(pluginRoot, '.codex-plugin/plugin.json'), diagnostics, 'MANIFEST_CODEX_JSON')
    if (!claude || !codex) continue
    if (claude.name !== packageName) fail('MANIFEST_NAME', `${relative}: plugin name must be ${packageName}.`)
    for (const key of ['name', 'description', 'version', 'homepage', 'repository', 'keywords']) {
      if (JSON.stringify(claude[key]) !== JSON.stringify(codex[key])) {
        fail('MANIFEST_PARITY', `${relative}: ${key} differs between plugin manifests.`)
      }
    }
    if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(claude.version ?? '')) {
      fail('MANIFEST_VERSION', `${relative}: plugin version must be stable numeric X.Y.Z without leading zeros.`)
    }
    if (claudeManifest && claude.version !== claudeManifest.version) {
      fail('MANIFEST_PACKAGE_VERSION', 'agent-os-work, agent-os-core and agent-os-dev must share one version.')
    }
    if (codex.skills !== './skills/') fail('MANIFEST_SKILLS_PATH', `${relative}: Codex skills path must be ./skills/.`)
    if (codex.homepage !== codex.interface?.websiteURL) {
      fail('MANIFEST_HOMEPAGE', `${relative}: Codex homepage and interface.websiteURL must match.`)
    }
    claudeManifest ??= claude
  }
  if (claudeManifest) {
    const config = read(path.join(root, 'docs-site/.vitepress/config.mjs'))
    if (!config.includes(`text: 'v${claudeManifest.version}'`)) {
      fail('MANIFEST_DOCS_VERSION', 'Documentation navigation version does not match manifests.')
    }
    const manifestDocs = read(path.join(root, 'docs-site/reference/plugin-manifests.md'))
    const documentedVersions = [...manifestDocs.matchAll(/"version":\s*"([^"]+)"/g)].map((match) => match[1])
    if (documentedVersions.length < 2 || documentedVersions.some((version) => version !== claudeManifest.version)) {
      fail('MANIFEST_DOCS_VERSION', 'Documented manifest examples do not match the release version.')
    }
  }
  if (npmManifest && claudeManifest) {
    if (npmManifest.name !== '@sockulags/agent-os') {
      fail('MANIFEST_NPM_NAME', 'npm package name must be @sockulags/agent-os.')
    }
    if (npmManifest.version !== claudeManifest.version) {
      fail('MANIFEST_NPM_VERSION', 'npm package version must match the plugin manifests.')
    }
    if (npmManifest.type !== 'module') {
      fail('MANIFEST_NPM_TYPE', 'npm package must use ES modules.')
    }
    if (npmManifest.bin?.['agent-os'] !== './cli/index.mjs') {
      fail('MANIFEST_NPM_BIN', 'npm package must expose the agent-os CLI.')
    }
    if (!Array.isArray(npmManifest.files) || !npmManifest.files.includes('plugins/')) {
      fail('MANIFEST_NPM_PLUGINS', 'npm package must include the plugins directory with both packages and their hooks.')
    }
    if (!fs.existsSync(path.join(root, 'cli/index.mjs'))) {
      fail('MANIFEST_NPM_CLI', 'cli/index.mjs is required by the npm package.')
    }
    if (!fs.existsSync(path.join(root, 'cli/index.test.mjs'))) {
      fail('MANIFEST_NPM_TEST', 'cli/index.test.mjs is required by the npm package.')
    }
    if (npmManifest.scripts?.['verify:release'] !== 'node scripts/verify-release.mjs') {
      fail('RELEASE_VERIFY_SCRIPT', 'npm verify:release must run scripts/verify-release.mjs.')
    }
    const changelog = read(path.join(root, 'docs-site/changelog.md'))
    const escapedVersion = npmManifest.version.replaceAll('.', '\\.')
    if (!new RegExp(`^## ${escapedVersion} —`, 'm').test(changelog)) {
      fail('CHANGELOG_RELEASE_HEADING', `Changelog must have a dedicated ${npmManifest.version} heading.`)
    }
  }

  const hooksFile = 'plugins/agent-os-dev/hooks/hooks.json'
  const hooksManifest = json(path.join(root, hooksFile), diagnostics, 'HOOKS_JSON')
  const windowsCommand = (entry) => {
    const match = typeof entry?.commandWindows === 'string'
      ? /^powershell\.exe -NoProfile -NonInteractive -EncodedCommand ([A-Za-z0-9+/]+={0,2})$/.exec(entry.commandWindows)
      : null
    if (!match) return null
    const bytes = Buffer.from(match[1], 'base64')
    return bytes.toString('base64') === match[1] ? bytes.toString('utf16le') : null
  }
  const managedHook = (groups, marker) => (Array.isArray(groups) ? groups : [])
    .flatMap((group) => Array.isArray(group?.hooks) ? group.hooks : [])
    .find((entry) => entry?.type === 'command' && typeof entry.command === 'string' && entry.command.includes(marker))
  if (hooksManifest) {
    if (typeof hooksManifest.description !== 'string' || !hooksManifest.description.trim()) {
      fail('HOOKS_DESCRIPTION', `${hooksFile} must have a description.`)
    }
    const hookEvents = hooksManifest.hooks
    const allowedEvents = ['SessionStart', 'PreToolUse', 'Stop']
    if (!hookEvents || typeof hookEvents !== 'object' || Array.isArray(hookEvents) ||
        Object.keys(hookEvents).some((event) => !allowedEvents.includes(event)) ||
        allowedEvents.some((event) => !Array.isArray(hookEvents[event]))) {
      fail('HOOKS_EVENTS', `${hooksFile} must define exactly the SessionStart, PreToolUse, and Stop hooks.`)
    } else {
      const expected = [
        ['Stop', '--agent-os-hook=quality-ratchet', 'quality-delta.mjs'],
        ['SessionStart', '--agent-os-hook=guards', 'guards.mjs'],
        ['PreToolUse', '--agent-os-hook=guards', 'guards.mjs']
      ]
      for (const [event, marker, script] of expected) {
        const entry = managedHook(hookEvents[event], marker)
        if (!entry || !entry.command.includes(script) || !entry.command.includes('${CLAUDE_PLUGIN_ROOT}')) {
          fail('HOOKS_RUNNER', `${hooksFile}: ${event} must call the packaged ${script} runner.`)
          continue
        }
        const expectedWindows = `$runner = Join-Path $env:PLUGIN_ROOT 'skills\\quality-ratchet\\scripts\\${script}'; node $runner hook ${marker}`
        if (typeof entry.commandWindows !== 'string' || entry.commandWindows.includes('"') ||
            windowsCommand(entry) !== expectedWindows) {
          fail('HOOKS_WINDOWS_COMMAND', `${hooksFile}: ${event} must define a Windows-safe Codex commandWindows hook.`)
        }
      }
    }
  }

  const claudeMarketplace = json(path.join(root, '.claude-plugin/marketplace.json'), diagnostics, 'MARKETPLACE_CLAUDE_JSON')
  const codexMarketplace = json(path.join(root, '.agents/plugins/marketplace.json'), diagnostics, 'MARKETPLACE_CODEX_JSON')
  const listed = (plugins, source) => JSON.stringify((plugins ?? []).map((plugin) => [plugin?.name, source(plugin)]))
  const expectedPlugins = JSON.stringify(Object.keys(packageRoots).map((name) => [name, `./plugins/${name}`]))
  if (listed(claudeMarketplace?.plugins, (plugin) => plugin?.source) !== expectedPlugins) {
    fail('MARKETPLACE_CLAUDE', 'Claude marketplace must expose agent-os-work, agent-os-core and agent-os-dev from ./plugins/<name>.')
  }
  if (listed(codexMarketplace?.plugins, (plugin) => plugin?.source?.source === 'local' ? plugin.source.path : null) !== expectedPlugins) {
    fail('MARKETPLACE_CODEX', 'Codex marketplace must expose local agent-os-work, agent-os-core and agent-os-dev from ./plugins/<name>.')
  }

  const workPolicy = read(path.join(root, 'policy.md')).replace(/\r\n/g, '\n')
  if (workPolicy !== read(path.join(root, 'plugins/agent-os-work/policy.md')).replace(/\r\n/g, '\n')) {
    fail('WORK_POLICY_PARITY', 'The Work plugin policy must match policy.md.')
  }
  const policyText = read(path.join(root, 'plugins/agent-os-dev/policy.md')).replace(/\r\n/g, '\n')
  if (!/^## Development workflows$/m.test(policyText)) {
    fail('POLICY_DEV_SECTION', 'The classic policy must keep its development rules under "## Development workflows".')
  }
  const policyCopy = path.join(root, 'plugins/agent-os-dev/skills/init-agent-os/policy.md')
  if (!fs.existsSync(policyCopy) || read(policyCopy).replace(/\r\n/g, '\n') !== policyText) {
    fail('POLICY_COPY_PARITY', 'plugins/agent-os-dev/skills/init-agent-os/policy.md must match the classic policy.')
  }

  const evalManifestFile = path.join(root, 'evals/cases/manifest.json')
  const evalManifest = json(evalManifestFile, diagnostics, 'EVAL_MANIFEST_JSON')
  if (evalManifest) {
    if (evalManifest.schema !== 1) fail('EVAL_MANIFEST_SCHEMA', 'Eval manifest schema must be 1.')
    const evalSkills = Object.keys(evalManifest.skills ?? {}).sort()
    if (!sortedEqual(skillNames, evalSkills)) {
      fail('EVAL_SKILL_PARITY', `Eval manifest and skills differ: skills=${skillNames.join(',')} evals=${evalSkills.join(',')}.`)
    }
    for (const name of skillNames) {
      const cases = evalManifest.skills?.[name]
      for (const polarity of ['positive', 'negative']) {
        const refs = cases?.[polarity]
        if (!Array.isArray(refs) || new Set(refs).size < 2) {
          fail('EVAL_CASE_COUNT', `${name}: at least two unique ${polarity} cases are required.`)
          continue
        }
        for (const reference of refs) {
          const separator = reference.indexOf('#')
          const fileName = separator >= 0 ? reference.slice(0, separator) : reference
          const caseName = separator >= 0 ? reference.slice(separator + 1) : ''
          const caseFile = path.join(root, 'evals/cases', fileName)
          const fileOwner = fileName === `${name}.md` || fileName.startsWith(`${name}-`)
          const positiveName = /^Positive(?:\s|$)/.test(caseName) || /-P\d/.test(caseName)
          const negativeName = /^Negative(?:\s|$)/.test(caseName) || /-N\d/.test(caseName)
          if (!fileOwner) {
            fail('EVAL_CASE_OWNER', `${name}: ${reference} is not owned by this skill.`)
          }
          if ((polarity === 'positive' && !positiveName) || (polarity === 'negative' && !negativeName)) {
            fail('EVAL_CASE_POLARITY', `${name}: ${reference} does not match ${polarity} polarity.`)
          }
          if (!caseName || !fs.existsSync(caseFile) || !read(caseFile).includes(`| ${caseName} |`)) {
            fail('EVAL_CASE_REF', `${name}: unresolved ${polarity} case ${reference}.`)
          }
        }
      }
    }
  }

  const activeMigrationFiles = [
    path.join(root, 'README.md'),
    path.join(root, 'policy.md'),
    path.join(root, 'package.json'),
    ...filesUnder(path.join(root, 'plugins'), (file) => !file.includes(`${path.sep}agents${path.sep}`) || file.endsWith('.yaml')),
    ...filesUnder(path.join(root, 'docs-site'), (file) =>
      !file.includes(`${path.sep}.vitepress${path.sep}`) && !file.includes(`${path.sep}node_modules${path.sep}`)),
    ...filesUnder(path.join(root, 'evals/cases'), (file) => true),
    ...filesUnder(path.join(root, 'scripts'), (file) => true)
  ].filter((file, index, all) => all.indexOf(file) === index && fs.existsSync(file) &&
    path.resolve(file) !== path.resolve(scriptDir, 'validate-agent-os.mjs'))
  const retiredPlanningNames = ['guide' + '-me', 'chart' + '-work']
  const legacyWorkflowPattern = new RegExp(`(?:${retiredPlanningNames.join('|')}|skills/(?:${retiredPlanningNames.join('|')}))`)
  for (const file of activeMigrationFiles) {
    const content = read(file)
    if (legacyWorkflowPattern.test(content)) {
      fail('LEGACY_WORKFLOW_REFERENCE', `${path.relative(root, file)} still references retired planning entry points.`)
    }
  }

  checkContains(diagnostics, path.join(root, 'plugins/agent-os-dev/skills/deliver-work/SKILL.md'), [
    '**Outcome:**',
    '**Boundaries:**',
    '**Ground truth:**',
    'An implementation request authorizes in-scope repository edits.',
    'The record is working memory,',
    'Independent review is required unless',
    'one localized defect',
    'A wait tool alone is not a launch mechanism.',
    'stop before',
    'mutation with a review-required handoff.',
    'the next review tool action after freezing the candidate must be',
    'Never call a wait tool with empty',
    'construct a `/root/...` reviewer label yourself.',
    'do not create a panel by default',
    'A reviewer label written by the implementer',
    'Self-review never',
    'substitutes for required independent review.',
    'Handle discoveries without fragmenting the mission',
    'necessary technical detail is solved',
    'missed technical prerequisite',
    'incorrect order is corrected',
    'targeted `shape-work`',
    'reopening that decision through',
    'Diagnose technical blockers before forwarding them',
    'Continue independent authorized work',
    'No workflow grants tracker write access automatically',
    'Pending tracker updates',
    'aggregate verification',
    'Child success never closes'
  ], 'DELIVER_CONTRACT')

  checkContains(diagnostics, path.join(root, 'plugins/agent-os-dev/skills/check-work/SKILL.md'), [
    'before reading repository code or the diff',
    'check-work report',
    'check-work fix',
    'fresh-context, read-only reviewer',
    'real host reviewer launch tool',
    'report `BLOCKED`',
    'Priority and title',
    'Exact location',
    'Evidence and impact',
    'Required change',
    'Omit speculative and cosmetic findings.',
    'scope-guard',
    'simplify',
    'proportional-testing',
    'diagnose-before-fix',
    'verify-before-done',
    '`APPROVED`, `CHANGES_REQUESTED`, or `BLOCKED`'
  ], 'CHECK_WORK_CONTRACT')

  checkContains(diagnostics, path.join(root, 'plugins/agent-os-core/skills/plan-work/SKILL.md'), [
    'Own the coherent mission',
    'Choose planning depth internally',
    'Use [capture-intent]',
    'Use [explain-work]',
    'The plan is ready when delivery',
    'the decision ticket is canonical',
    'claim an open frontier ticket',
    'never infer parallel workers',
    'compare-and-swap',
    'canonical handoff',
    'Reconsideration',
    'confirmed or replaced',
    'No planning skill grants external write access',
    'Pending tracker updates',
    '## Settle the interface',
    'its `## Interface` section',
    'continue into `design-work`',
    'never a required step',
    'Left to delivery:'
  ], 'PLAN_WORK_CONTRACT')

  // The spec always answers the interface. Sketching is the developer's choice: design-work owns
  // the sketches when they want them, and shape-work hands open questions back instead of sketching.
  checkContains(diagnostics, path.join(root, 'plugins/agent-os-core/skills/plan-work/references/spec-template.md'), [
    '## Interface',
    'Write `None` when nothing a person sees or does',
    'Deferred to <who> by <when>:',
    'Left to delivery:',
    'Never delete.'
  ], 'DESIGN_STEP_CONTRACT')
  checkContains(diagnostics, path.join(root, 'plugins/agent-os-dev/skills/design-work/SKILL.md'), [
    'requires this skill.',
    'this skill is not tied to any tool',
    'When the policy sets no medium, ask once',
    'Do not add Storybook or another dependency on your own',
    'Images are always available',
    'must stand on its own',
    'never a path that exists only on this machine',
    'Offer to save the answer',
    'is a proposal',
    'scripts/render-sketch.mjs',
    'Deferred to <who> by <when>:',
    'never change a shared component',
    'Render each screen inside the layout',
    'Do not decide a product preference for them.',
    "Write the outcome into the spec's `## Interface` section,",
    'a sketch is never promoted to',
    'every sketch opens and renders without errors in its medium',
    'open a draft pull',
    'Never record your',
    'Report a check you could not run instead of claiming it.'
  ], 'DESIGN_STEP_CONTRACT')
  checkContains(diagnostics, path.join(root, 'plugins/agent-os-dev/skills/shape-work/SKILL.md'), [
    'Shape-work does not settle the interface',
    'return that interface question to `plan-work`',
    'A surface left to delivery blocks nothing'
  ], 'DESIGN_STEP_CONTRACT')

  checkContains(diagnostics, path.join(root, 'plugins/agent-os-core/skills/plan-work/references/map.md'), [
    'The map orients.',
    'Identity is `(origin map, ticket key)`',
    '## Claims',
    '## Reconsiderations',
    'Decision under review:',
    'Why now:',
    'Outcome: confirmed | replaced',
    '## Shaping handoffs',
    '## Delivery-ready branches',
    'Branch key:',
    'Canonical plan:',
    'Search before creating',
    'not to `delivery-ready`',
    'A selected branch in shaping keeps the map open.'
  ], 'PLAN_HANDOFF_CONTRACT')

  checkContains(diagnostics, path.join(root, 'plugins/agent-os-dev/skills/init-agent-os/SKILL.md'), [
    'evidence may recommend an answer but does not settle one',
    '## Working agreement',
    'Use your recommendations for the rest',
    'holds for the whole run',
    'so the hosts load it',
    'it never repeats the interview',
    'what do you want to change?',
    'Write only the chosen areas',
    '## My working preferences',
    'never grant merge, deploy, or external-effect'
  ], 'INIT_ONBOARDING_CONTRACT')

  checkContains(diagnostics, path.join(root, 'plugins/agent-os-dev/skills/shape-work/SKILL.md'), [
    'references/implementation-issues.md',
    'create or reuse its implementation issues',
    'Multiple issues do not imply',
    'Shape-work is complete only when',
    'reconcile the issue links and readiness back into',
    'coherent delivery unit',
    'separate commit, session, file, or technical layer',
    'epic contract',
    'aggregate verification',
    'A child issue does not authorize',
    'A unit is a self-contained work order',
    '**Change surface:**',
    '**Target shape:**',
    'is not acceptance',
    'read each unit as a worker',
    'not a design document',
    'at most three risks',
    'Whatever would not change what they build or check comes out.'
  ], 'SHAPE_IMPLEMENTATION_ISSUES')
  checkContains(diagnostics, path.join(root, 'plugins/agent-os-dev/skills/shape-work/references/implementation-issues.md'), [
    'A selected product branch is not `delivery-ready`',
    'Identity is `(origin, unit key)`',
    'Status: ready | blocked',
    '## Outcome',
    '## Boundaries',
    '## Change surface',
    '## Target shape',
    '## Acceptance',
    '## Ground truth',
    '## Dependencies',
    '## Delivery target',
    'the existence of several issues never invokes or recommends batch-work by itself',
    'branch from shaping to `delivery-ready` only when',
    '## Epic contract',
    'Children or delivery units:',
    'Final verification owner:',
    'Green child'
  ], 'IMPLEMENTATION_ISSUE_CONTRACT')

  checkContains(diagnostics, path.join(root, 'plugins/agent-os-dev/skills/batch-work/references/manifest.md'), [
    'agent_os_batch: 2',
    'Statuses are `planned`, `running`, `reconciling`, `verifying`, `ready`, `delivered`, and `blocked`.',
    'manifest_hash: ""',
    '```json batch-plan',
    '```json batch-task',
    '```json batch-runtime',
    'Identity is `(batch_id, task_key)`',
    'Hashes detect definition drift; they do not represent human approval.',
    'Worker-local checks are useful context but are not proof',
    '## Shared verification contract',
    'canonical epic contract',
    'aggregate_checks'
  ], 'BATCH_MANIFEST_CONTRACT')
  checkContains(diagnostics, path.join(root, 'plugins/agent-os-dev/skills/batch-work/SKILL.md'), [
    'The request defines whether',
    'A planning-only request stops here;',
    'Each worker gets',
    'Individual worker checks never substitute for aggregate verification.',
    'Batch-work consumes an existing set of implementation-ready',
    'only when the developer explicitly requests an integrated batch',
    'missing coherent delivery structure to `plan-work`',
    'epic or feature\'s aggregate verification'
  ], 'BATCH_WORKFLOW_CONTRACT')
  checkContains(diagnostics, path.join(root, 'plugins/agent-os-dev/skills/deliver-work/SKILL.md'), [
    '## Confirm one delivery unit',
    'one coherent implementation issue',
    'stop before mutation and return it for',
    'Do not choose `batch-work`',
    '## Finish a whole intent',
    'surface may be `Open:` or `Deferred to`',
    'it needs no separate review',
    'stays the developer\'s explicit choice',
    'Never merge unless the'
  ], 'DELIVER_UNIT_CONTRACT')
  checkContains(diagnostics, path.join(root, 'plugins/agent-os-dev/skills/dispatch-next/SKILL.md'), [
    'one selected',
    'implementation-ready issue to `deliver-work`',
    'only when the developer',
    'issue count alone',
    'broad or mission-level planning to `plan-work`'
  ], 'DISPATCH_ROUTE_CONTRACT')
  checkContains(diagnostics, path.join(root, 'plugins/agent-os-core/skills/scope-guard/SKILL.md'), [
    'Relation, required',
    'Relation, adjacent',
    'Relation, unrelated',
    'Mandate, covered',
    'Mandate, new decision or external action',
    'Risk controls how covered work',
    'risk area does not automatically require new permission',
    'returns to `plan-work`',
    'A motivated split of required work goes',
    'Tracker readiness or an existing issue does not grant mutation authority'
  ], 'SCOPE_TWO_AXIS_CONTRACT')
  checkContains(diagnostics, path.join(root, 'plugins/agent-os-dev/skills/deliver-work/SKILL.md'), [
    'The coordinator owns integration, aggregate review, and aggregate',
    'verification.'
  ], 'BATCH_DELIVERY_BOUNDARY')
  checkContains(diagnostics, path.join(root, 'plugins/agent-os-dev/skills/batch-work/SKILL.md'), [
    'Treat the integrated batch as material.',
    '../deliver-work/SKILL.md#review-gate'
  ], 'BATCH_REVIEW_GATE')
  for (const script of ['manifest-hash.mjs', 'test-manifest-hash.mjs']) {
    if (!fs.existsSync(path.join(root, 'plugins/agent-os-dev/skills/batch-work/scripts', script))) {
      fail('BATCH_HASH_SCRIPT', `plugins/agent-os-dev/skills/batch-work/scripts/${script} is required.`)
    }
  }
  checkContains(diagnostics, path.join(root, '.github/workflows/validate.yml'), [
    'node plugins/agent-os-dev/skills/batch-work/scripts/test-manifest-hash.mjs'
  ], 'BATCH_HASH_SCRIPT')
  if (!read(path.join(root, 'evals/cases/workflow-non-invocation.md')).includes('| W7 |') ||
      !read(path.join(root, 'evals/cases/workflow-non-invocation.md')).includes('| batch-work |')) {
    fail('BATCH_NON_INVOCATION', 'batch-work must retain an explicit non-invocation case.')
  }

  for (const file of filesUnder(path.join(root, 'docs-site'), (candidate) =>
    candidate.endsWith('.md') && !candidate.includes(`${path.sep}.vitepress${path.sep}`))) {
    if (/\b(?:ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|\d+)\s+skills\b/i.test(stripFencedCode(read(file)))) {
      fail('DOCS_SKILL_COUNT', `${path.relative(root, file)}: hardcoded skill count in documentation prose; counts drift — link the skills overview instead.`)
    }
  }

  const markdownRoots = [
    path.join(root, 'README.md'),
    path.join(root, 'policy.md'),
    ...filesUnder(path.join(root, 'plugins'), (file) => file.endsWith('.md')),
    ...filesUnder(path.join(root, '.agents/skills'), (file) => file.endsWith('.md')),
    ...filesUnder(path.join(root, 'docs-site'), (file) =>
      file.endsWith('.md') && !file.includes(`${path.sep}.vitepress${path.sep}`)),
    ...filesUnder(path.join(root, 'evals/cases'), (file) => file.endsWith('.md'))
  ]
  for (const file of markdownRoots) {
    const content = stripFencedCode(read(file))
    for (const match of content.matchAll(/!?\[[^\]]*]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/g)) {
      if (!linkExists(file, match[1], root)) {
        fail('LINK_BROKEN', `${path.relative(root, file)} -> ${match[1]}`)
      }
      const owner = Object.values(packageRoots).find((pluginRoot) => file.startsWith(pluginRoot + path.sep))
      const target = match[1].split('#')[0]
      if (owner && target && !/^(https?:|mailto:|\/)/.test(target)) {
        const resolved = path.resolve(path.dirname(file), decodeURIComponent(target))
        if (!resolved.startsWith(owner + path.sep)) {
          fail('LINK_CROSS_PACKAGE', `${path.relative(root, file)} -> ${match[1]} leaves its plugin; name the other skill instead.`)
        }
      }
    }
  }

  return diagnostics.sort((a, b) => a.code.localeCompare(b.code) || a.message.localeCompare(b.message))
}

function main() {
  const args = process.argv.slice(2)
  if (args.length > 2 || (args.length === 2 && args[0] !== '--root') || args.length === 1) {
    console.error('Usage: node scripts/validate-agent-os.mjs [--root <repository>]')
    process.exitCode = 2
    return
  }
  const root = args.length === 2 ? path.resolve(args[1]) : path.resolve(scriptDir, '..')
  try {
    const diagnostics = validate(root)
    if (diagnostics.length) {
      for (const diagnostic of diagnostics) console.error(`${diagnostic.code}: ${diagnostic.message}`)
      console.error(`agent-os validation failed with ${diagnostics.length} violation(s).`)
      process.exitCode = 1
    } else {
      console.log('agent-os validation passed.')
    }
  } catch (error) {
    console.error(`VALIDATOR_INTERNAL: ${error.stack ?? error.message}`)
    process.exitCode = 2
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main()
