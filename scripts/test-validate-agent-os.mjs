#!/usr/bin/env node

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { validate } from './validate-agent-os.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const temporaryRoots = []

function fixture() {
  const target = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-os-validator-'))
  temporaryRoots.push(target)
  for (const item of [
    '.agents', '.claude-plugin', '.github', 'cli', 'docs-site', 'plugins', 'scripts',
    'AGENTS.md', 'CLAUDE.md', 'README.md', 'package.json', 'policy.md'
  ]) {
    fs.cpSync(path.join(root, item), path.join(target, item), {
      recursive: true,
      filter: (source) => ![
        `${path.sep}node_modules${path.sep}`,
        `${path.sep}.vitepress${path.sep}cache${path.sep}`,
        `${path.sep}.vitepress${path.sep}dist${path.sep}`
      ].some((segment) => `${source}${path.sep}`.includes(segment))
    })
  }
  return target
}

function rewrite(file, transform) {
  const original = fs.readFileSync(file, 'utf8')
  const lineEnding = original.includes('\r\n') ? '\r\n' : '\n'
  const transformed = transform(original.replace(/\r\n/g, '\n'))
  fs.writeFileSync(file, transformed.replace(/\r\n/g, '\n').replace(/\n/g, lineEnding))
}

function expectFailure(name, mutate, expectedCode) {
  const target = fixture()
  mutate(target)
  const codes = validate(target).map((diagnostic) => diagnostic.code)
  assert(codes.includes(expectedCode), `${name}: expected ${expectedCode}, got ${codes.join(', ')}`)
  console.log(`PASS red case: ${name} -> ${expectedCode}`)
}

function expectPass(name, mutate) {
  const target = fixture()
  mutate(target)
  const diagnostics = validate(target)
  assert.deepEqual(diagnostics, [], `${name}: expected no diagnostics, got ${diagnostics.map((item) => item.code).join(', ')}`)
  console.log(`PASS non-regression: ${name}`)
}

try {
  assert.deepEqual(validate(root), [], 'repository baseline must pass before red cases')
  console.log('PASS baseline')

  expectPass('unrelated later npm helper does not affect public install validation', (target) => {
    fs.appendFileSync(path.join(target, 'scripts/verify-release.mjs'),
      "\nfunction unrelatedLaterHelper() {\n  run('npm', ['unrelated'], { cwd: root })\n}\n")
  })

  expectFailure('frontmatter name mismatch', (target) => {
    rewrite(path.join(target, 'plugins/agent-os/skills/build-or-fix/SKILL.md'), (text) => text.replace('name: build-or-fix', 'name: wrong-name'))
  }, 'SKILL_NAME')

  expectFailure('unquoted colon in description', (target) => {
    rewrite(path.join(target, 'plugins/agent-os/skills/build-or-fix/SKILL.md'), (text) =>
      text.replace(/^description: /m, 'description: Scope rule: '))
  }, 'SKILL_DESCRIPTION_YAML')

  expectFailure('manifest version mismatch', (target) => {
    const file = path.join(target, 'plugins/agent-os/.codex-plugin/plugin.json')
    const manifest = JSON.parse(fs.readFileSync(file, 'utf8'))
    manifest.version = '9.9.9'
    fs.writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`)
  }, 'MANIFEST_PARITY')

  expectFailure('npm package version mismatch', (target) => {
    const file = path.join(target, 'package.json')
    const manifest = JSON.parse(fs.readFileSync(file, 'utf8'))
    manifest.version = '9.9.9'
    fs.writeFileSync(file, JSON.stringify(manifest, null, 2) + '\n')
  }, 'MANIFEST_NPM_VERSION')

  expectFailure('npm package name mismatch', (target) => {
    const file = path.join(target, 'package.json')
    const manifest = JSON.parse(fs.readFileSync(file, 'utf8'))
    manifest.name = 'agent-os'
    fs.writeFileSync(file, JSON.stringify(manifest, null, 2) + '\n')
  }, 'MANIFEST_NPM_NAME')

  expectFailure('npm package omits the plugin packages', (target) => {
    const file = path.join(target, 'package.json')
    const manifest = JSON.parse(fs.readFileSync(file, 'utf8'))
    manifest.files = manifest.files.filter((entry) => entry !== 'plugins/agent-os/')
    fs.writeFileSync(file, JSON.stringify(manifest, null, 2) + '\n')
  }, 'MANIFEST_NPM_PLUGINS')

  expectFailure('the marketplace drops the plugin', (target) => {
    const file = path.join(target, '.claude-plugin/marketplace.json')
    const marketplace = JSON.parse(fs.readFileSync(file, 'utf8'))
    marketplace.plugins = marketplace.plugins.filter((plugin) => plugin.name !== 'agent-os')
    fs.writeFileSync(file, JSON.stringify(marketplace, null, 2) + '\n')
  }, 'MARKETPLACE_CLAUDE')

  expectFailure('project policy surfaces drift', (target) => {
    fs.appendFileSync(path.join(target, 'CLAUDE.md'), '\nClaude-only release rule.\n')
  }, 'PROJECT_POLICY_PARITY')

  expectFailure('missing release verifier', (target) => {
    fs.rmSync(path.join(target, 'scripts/verify-release.mjs'))
  }, 'RELEASE_VERIFY_SCRIPT')

  expectFailure('public install is not an npm install', (target) => {
    rewrite(path.join(target, 'scripts/verify-release.mjs'), (text) =>
      text.replace("'install', packageSpec", "'add', packageSpec"))
  }, 'RELEASE_PUBLIC_INSTALL')

  expectFailure('public install omits the isolated npm prefix', (target) => {
    rewrite(path.join(target, 'scripts/verify-release.mjs'), (text) =>
      text.replace("'--prefix', toolRoot", "'--global', toolRoot"))
  }, 'RELEASE_PUBLIC_INSTALL')

  expectFailure('public install package is not version-pinned', (target) => {
    rewrite(path.join(target, 'scripts/verify-release.mjs'), (text) =>
      text.replace('const packageSpec = `${packageJson.name}@${version}`',
        'const packageSpec = `${packageJson.name}@latest`'))
  }, 'RELEASE_PUBLIC_INSTALL')

  expectFailure('public install rewrites the pinned npm package spec', (target) => {
    rewrite(path.join(target, 'scripts/verify-release.mjs'), (text) =>
      text.replace("packageSpec, '--prefix'", "packageSpec.replace(version, 'latest'), '--prefix'"))
  }, 'RELEASE_PUBLIC_INSTALL')

  expectFailure('public install omits npm safety flags', (target) => {
    rewrite(path.join(target, 'scripts/verify-release.mjs'), (text) =>
      text.replace("'--ignore-scripts'", "'--ignore-scripts-disabled'"))
  }, 'RELEASE_PUBLIC_INSTALL')

  expectFailure('public install shadows the pinned package spec', (target) => {
    rewrite(path.join(target, 'scripts/verify-release.mjs'), (text) =>
      text.replace("    const npmInstallArgs = [",
        "    const packageSpec = `${packageJson.name}@latest`\n    const npmInstallArgs = ["))
  }, 'RELEASE_PUBLIC_INSTALL')

  expectFailure('public install shadows the temporary cwd', (target) => {
    rewrite(path.join(target, 'scripts/verify-release.mjs'), (text) =>
      text.replace("    const npmInstallArgs = [",
        "    const cwd = root\n    const npmInstallArgs = ["))
  }, 'RELEASE_PUBLIC_INSTALL')

  expectFailure('public install shadows the temporary tool root', (target) => {
    rewrite(path.join(target, 'scripts/verify-release.mjs'), (text) =>
      text.replace("    const npmInstallArgs = [",
        "    const toolRoot = root\n    const npmInstallArgs = ["))
  }, 'RELEASE_PUBLIC_INSTALL')

  expectFailure('public install does not isolate the CLI cwd', (target) => {
    rewrite(path.join(target, 'scripts/verify-release.mjs'), (text) =>
      text.replace("run(process.execPath, [installedCli, ...installArgs], {\n      cwd,",
        "run(process.execPath, [installedCli, ...installArgs], {\n      cwd: root,"))
  }, 'RELEASE_PUBLIC_INSTALL')

  expectFailure('public install does not isolate the home', (target) => {
    rewrite(path.join(target, 'scripts/verify-release.mjs'), (text) =>
      text.replace('HOME: home', 'HOME: process.env.HOME'))
  }, 'RELEASE_PUBLIC_INSTALL')

  expectFailure('public install invokes a bin instead of the installed CLI', (target) => {
    rewrite(path.join(target, 'scripts/verify-release.mjs'), (text) =>
      text.replace('run(process.execPath, [installedCli, ...installArgs],', "run('agent-os', installArgs,"))
  }, 'RELEASE_PUBLIC_INSTALL')

  expectFailure('public install changes its CLI install arguments', (target) => {
    rewrite(path.join(target, 'scripts/verify-release.mjs'), (text) =>
      text.replace("'--platform', 'both'", "'--platform', 'codex'"))
  }, 'RELEASE_PUBLIC_INSTALL')

  expectFailure('public install CLI path escapes the tool root', (target) => {
    rewrite(path.join(target, 'scripts/verify-release.mjs'), (text) =>
      text.replace("      toolRoot, 'node_modules'", "      cwd, 'node_modules'"))
  }, 'RELEASE_PUBLIC_INSTALL')

  expectFailure('npm publish workflow loses OIDC permission', (target) => {
    rewrite(path.join(target, '.github/workflows/publish.yml'), (text) =>
      text.replace('id-token: write', 'id-token: read'))
  }, 'RELEASE_PUBLISH_WORKFLOW')

  expectFailure('missing current changelog heading', (target) => {
    const version = JSON.parse(fs.readFileSync(path.join(target, 'package.json'), 'utf8')).version
    rewrite(path.join(target, 'docs-site/changelog.md'), (text) =>
      text.replace(`## ${version}`, `### ${version}`))
  }, 'CHANGELOG_RELEASE_HEADING')

  expectFailure('broken relative link', (target) => {
    fs.appendFileSync(path.join(target, 'README.md'), '\n[broken](missing-contract.md)\n')
  }, 'LINK_BROKEN')

  expectFailure('Claude cannot select a skill on its own', (target) => {
    rewrite(path.join(target, 'plugins/agent-os/skills/plan-change/SKILL.md'),
      (text) => text.replace('description:', 'disable-model-invocation: true\ndescription:'))
  }, 'SKILL_AUTOMATIC')

  expectFailure('Codex cannot select a skill on its own', (target) => {
    const agents = path.join(target, 'plugins/agent-os/skills/plan-change/agents')
    fs.mkdirSync(agents)
    fs.writeFileSync(path.join(agents, 'openai.yaml'), 'policy:\n  allow_implicit_invocation: false\n')
  }, 'SKILL_AUTOMATIC')

  expectFailure('a skill is missing from the overview', (target) => {
    rewrite(path.join(target, 'README.md'), (text) => text.replace('| `draw-flow` |', '| draw-flow |'))
  }, 'SKILL_OVERVIEW')

  expectFailure('the start page describes a skill differently', (target) => {
    rewrite(path.join(target, 'docs-site/.vitepress/theme/skills.json'), (text) => text.replace('Decide a screen', 'Draw a screen'))
  }, 'SKILL_OVERVIEW')

  expectFailure('too few trigger cases', (target) => {
    rewrite(path.join(target, '.agents/skills/writing-skills/trigger-cases.md'), (text) => text.replace('- Skip: ', '- '))
  }, 'TRIGGER_CASES')

  expectFailure('a second plugin is added', (target) => {
    fs.mkdirSync(path.join(target, 'plugins', 'another'))
  }, 'PLUGIN_ONLY')

  expectFailure('hooks return', (target) => {
    fs.mkdirSync(path.join(target, 'plugins/agent-os/hooks'))
  }, 'PLUGIN_HOOKS')

  expectFailure('leading-zero release version', (target) => {
    const currentVersion = JSON.parse(fs.readFileSync(path.join(target, 'plugins/agent-os/.claude-plugin/plugin.json'), 'utf8')).version
    for (const manifestPath of [
      'plugins/agent-os/.claude-plugin/plugin.json', 'plugins/agent-os/.codex-plugin/plugin.json'
    ]) {
      const file = path.join(target, manifestPath)
      const manifest = JSON.parse(fs.readFileSync(file, 'utf8'))
      manifest.version = '01.4.2'
      fs.writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`)
    }
    rewrite(path.join(target, 'docs-site/.vitepress/config.mjs'), (text) => text.replace(`text: 'v${currentVersion}'`, "text: 'v01.4.2'"))
  }, 'MANIFEST_VERSION')
} finally {
  for (const target of temporaryRoots) fs.rmSync(target, { recursive: true, force: true })
}

console.log('validator red-case suite passed.')
