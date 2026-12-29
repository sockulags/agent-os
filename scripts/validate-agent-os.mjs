#!/usr/bin/env node

import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath, pathToFileURL } from 'node:url'

// About 4,500 tokens at four characters per token.
const SKILL_COMPACTION_CHARS = 18000
const PLUGIN = 'agent-os'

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
  return new Map([...content.matchAll(/^\| `([a-z-]+)` \| ([^|]+?) \|/gm)].map((match) => [match[1], match[2]]))
}

export function validate(root = path.resolve(scriptDir, '..')) {
  const diagnostics = []
  const fail = (code, message) => diagnostics.push({ code, message })
  const pluginRoot = path.join(root, 'plugins', PLUGIN)
  const skillsRoot = path.join(pluginRoot, 'skills')
  const skillNames = fs.existsSync(skillsRoot)
    ? fs.readdirSync(skillsRoot).filter((name) => fs.existsSync(path.join(skillsRoot, name, 'SKILL.md'))).sort()
    : []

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
    const dir = path.join(skillsRoot, name)
    const skillText = read(path.join(dir, 'SKILL.md'))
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

    // Every skill must be available to the model on its own in all hosts.
    const gates = ['disable-model-invocation', 'user-invocable'].some((key) => Object.hasOwn(meta, key))
    if (gates || fs.existsSync(path.join(dir, 'agents/openai.yaml'))) {
      fail('SKILL_AUTOMATIC', `${name}: skills must not carry invocation gates.`)
    }
  }

  const readmeTable = skillTable(read(path.join(root, 'README.md')))
  const docsTable = skillTable(read(path.join(root, 'docs-site/skills.md')))
  for (const [surface, table] of [['README.md', readmeTable], ['docs-site/skills.md', docsTable]]) {
    if (!sortedEqual(skillNames, [...table.keys()])) fail('SKILL_OVERVIEW', `${surface}: skill table differs from the skills.`)
  }
  for (const [name, summary] of readmeTable) {
    if (docsTable.get(name) !== summary) fail('SKILL_OVERVIEW', `${name}: README.md and docs-site/skills.md disagree.`)
  }
  const siteSkills = json(path.join(root, 'docs-site/.vitepress/theme/skills.json'), diagnostics, 'SKILL_SITE_JSON') ?? []
  if (JSON.stringify(siteSkills.map(({ name, summary }) => [name, summary])) !== JSON.stringify([...readmeTable])) {
    fail('SKILL_OVERVIEW', 'docs-site/.vitepress/theme/skills.json and README.md disagree.')
  }
  const cases = read(path.join(root, '.agents/skills/writing-skills/trigger-cases.md'))
  for (const name of skillNames) {
    const section = cases.split(/^## /m).find((part) => part.startsWith(name + '\n')) ?? ''
    for (const kind of ['Use', 'Skip']) {
      if (section.split('\n').filter((line) => line.startsWith(`- ${kind}: `)).length < 2) {
        fail('TRIGGER_CASES', `${name}: at least two "${kind}" cases are required.`)
      }
    }
  }

  const npmManifest = json(path.join(root, 'package.json'), diagnostics, 'MANIFEST_NPM_JSON')
  let claudeManifest = null
  const claude = json(path.join(pluginRoot, '.claude-plugin/plugin.json'), diagnostics, 'MANIFEST_CLAUDE_JSON')
  const codex = json(path.join(pluginRoot, '.codex-plugin/plugin.json'), diagnostics, 'MANIFEST_CODEX_JSON')
  if (claude && codex) {
    if (claude.name !== PLUGIN) fail('MANIFEST_NAME', `Plugin name must be ${PLUGIN}.`)
    for (const key of ['name', 'description', 'version', 'homepage', 'repository', 'keywords']) {
      if (JSON.stringify(claude[key]) !== JSON.stringify(codex[key])) {
        fail('MANIFEST_PARITY', `${key} differs between plugin manifests.`)
      }
    }
    if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(claude.version ?? '')) {
      fail('MANIFEST_VERSION', 'Plugin version must be stable numeric X.Y.Z without leading zeros.')
    }
    if (codex.skills !== './skills/') fail('MANIFEST_SKILLS_PATH', 'Codex skills path must be ./skills/.')
    if (codex.homepage !== codex.interface?.websiteURL) {
      fail('MANIFEST_HOMEPAGE', 'Codex homepage and interface.websiteURL must match.')
    }
    claudeManifest = claude
    if (!read(path.join(root, 'docs-site/.vitepress/config.mjs')).includes(`text: 'v${claude.version}'`)) {
      fail('MANIFEST_DOCS_VERSION', 'Documentation navigation version does not match manifests.')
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
    if (!Array.isArray(npmManifest.files) || !npmManifest.files.includes(`plugins/${PLUGIN}/`)) {
      fail('MANIFEST_NPM_PLUGINS', 'The package must include the plugin.')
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

  if (fs.readdirSync(path.join(root, 'plugins')).join() !== PLUGIN) {
    fail('PLUGIN_ONLY', `Only ${PLUGIN} belongs under plugins/.`)
  }
  if (fs.existsSync(path.join(pluginRoot, 'hooks'))) fail('PLUGIN_HOOKS', 'The plugin must not ship hooks.')

  const claudeMarketplace = json(path.join(root, '.claude-plugin/marketplace.json'), diagnostics, 'MARKETPLACE_CLAUDE_JSON')
  const codexMarketplace = json(path.join(root, '.agents/plugins/marketplace.json'), diagnostics, 'MARKETPLACE_CODEX_JSON')
  const listed = (plugins, source) => JSON.stringify((plugins ?? []).map((plugin) => [plugin?.name, source(plugin)]))
  const expectedPlugins = JSON.stringify([[PLUGIN, `./plugins/${PLUGIN}`]])
  if (listed(claudeMarketplace?.plugins, (plugin) => plugin?.source) !== expectedPlugins) {
    fail('MARKETPLACE_CLAUDE', 'Claude marketplace must expose only agent-os from ./plugins/<name>.')
  }
  if (listed(codexMarketplace?.plugins, (plugin) => plugin?.source?.source === 'local' ? plugin.source.path : null) !== expectedPlugins) {
    fail('MARKETPLACE_CODEX', 'Codex marketplace must expose only the local agent-os from ./plugins/<name>.')
  }

  const markdownRoots = [
    path.join(root, 'README.md'),
    path.join(root, 'policy.md'),
    ...filesUnder(path.join(root, 'plugins'), (file) => file.endsWith('.md')),
    ...filesUnder(path.join(root, '.agents/skills'), (file) => file.endsWith('.md')),
    ...filesUnder(path.join(root, 'docs-site'), (file) =>
      file.endsWith('.md') && !file.includes(`${path.sep}.vitepress${path.sep}`))
  ]
  for (const file of markdownRoots) {
    const content = stripFencedCode(read(file))
    for (const match of content.matchAll(/!?\[[^\]]*]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/g)) {
      if (!linkExists(file, match[1], root)) {
        fail('LINK_BROKEN', `${path.relative(root, file)} -> ${match[1]}`)
      }
      const target = match[1].split('#')[0]
      if (file.startsWith(pluginRoot + path.sep) && target && !/^(https?:|mailto:|\/)/.test(target) &&
          !path.resolve(path.dirname(file), decodeURIComponent(target)).startsWith(pluginRoot + path.sep)) {
        fail('LINK_CROSS_PACKAGE', `${path.relative(root, file)} -> ${match[1]} leaves the plugin.`)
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
