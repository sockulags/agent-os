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
    '.agents', '.claude-plugin', '.github', 'cli', 'docs-site', 'evals', 'plugins', 'scripts',
    'AGENTS.md', 'CLAUDE.md', 'README.md', 'package.json', 'policy.md'
  ]) {
    fs.cpSync(path.join(root, item), path.join(target, item), {
      recursive: true,
      filter: (source) => source !== path.join(root, 'plugins/teamwork/lokalt') && ![
        `${path.sep}node_modules${path.sep}`,
        `${path.sep}.vitepress${path.sep}cache${path.sep}`,
        `${path.sep}.vitepress${path.sep}dist${path.sep}`,
        `${path.sep}evals${path.sep}runs${path.sep}`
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
    rewrite(path.join(target, 'plugins/agent-os-work/skills/work/SKILL.md'), (text) => text.replace('name: work', 'name: wrong-name'))
  }, 'SKILL_NAME')

  expectFailure('unquoted colon in description', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-work/skills/work/SKILL.md'), (text) =>
      text.replace(/^description: /m, 'description: Scope rule: '))
  }, 'SKILL_DESCRIPTION_YAML')

  expectFailure('missing Codex manual gate', (target) => {
    fs.rmSync(path.join(target, 'plugins/agent-os-work/skills/work/agents/openai.yaml'))
  }, 'SKILL_MANUAL_GATE')

  expectFailure('overridden Codex manual gate', (target) => {
    fs.appendFileSync(path.join(target, 'plugins/agent-os-work/skills/work/agents/openai.yaml'), '\nallow_implicit_invocation: true\n')
  }, 'SKILL_MANUAL_GATE')

  expectFailure('a Work command becomes automatic', (target) => {
    rewrite(path.join(target, 'docs-site/skills/work.md'), (text) =>
      text.replace('**Invocation:** manual', '**Invocation:** automatic'))
  }, 'SKILL_INVOCATION_CLASS')

  expectFailure('manifest version mismatch', (target) => {
    const file = path.join(target, 'plugins/agent-os-work/.codex-plugin/plugin.json')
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
    manifest.files = manifest.files.filter((entry) => entry !== 'plugins/agent-os-work/')
    fs.writeFileSync(file, JSON.stringify(manifest, null, 2) + '\n')
  }, 'MANIFEST_NPM_PLUGINS')

  expectFailure('native hook adds an unsupported lifecycle event', (target) => {
    const file = path.join(target, 'plugins/agent-os-work/hooks/hooks.json')
    const hooks = JSON.parse(fs.readFileSync(file, 'utf8'))
    hooks.hooks.PostToolUse = []
    fs.writeFileSync(file, JSON.stringify(hooks, null, 2) + '\n')
  }, 'HOOKS_EVENTS')

  expectFailure('guard hook calls the wrong runner', (target) => {
    const file = path.join(target, 'plugins/agent-os-work/hooks/hooks.json')
    const hooks = JSON.parse(fs.readFileSync(file, 'utf8'))
    hooks.hooks.PreToolUse[0].hooks[0].command = hooks.hooks.PreToolUse[0].hooks[0].command.replace('gate.mjs', 'other.mjs')
    fs.writeFileSync(file, JSON.stringify(hooks, null, 2) + '\n')
  }, 'HOOKS_RUNNER')

  expectFailure('the Work policy copy drifts from the default policy', (target) => {
    fs.appendFileSync(path.join(target, 'plugins/agent-os-work/policy.md'), '\n- Extra rule.\n')
  }, 'WORK_POLICY_PARITY')

  expectFailure('the marketplace drops Work', (target) => {
    const file = path.join(target, '.claude-plugin/marketplace.json')
    const marketplace = JSON.parse(fs.readFileSync(file, 'utf8'))
    marketplace.plugins = marketplace.plugins.filter((plugin) => plugin.name !== 'agent-os-work')
    fs.writeFileSync(file, JSON.stringify(marketplace, null, 2) + '\n')
  }, 'MARKETPLACE_CLAUDE')

  expectFailure('native Windows hook embeds a command quote', (target) => {
    const file = path.join(target, 'plugins/agent-os-work/hooks/hooks.json')
    const hooks = JSON.parse(fs.readFileSync(file, 'utf8'))
    hooks.hooks.Stop[0].hooks[0].commandWindows += '"'
    fs.writeFileSync(file, JSON.stringify(hooks, null, 2) + '\n')
  }, 'HOOKS_WINDOWS_COMMAND')

  expectFailure('native Windows hook command is missing', (target) => {
    const file = path.join(target, 'plugins/agent-os-work/hooks/hooks.json')
    const hooks = JSON.parse(fs.readFileSync(file, 'utf8'))
    delete hooks.hooks.Stop[0].hooks[0].commandWindows
    fs.writeFileSync(file, JSON.stringify(hooks, null, 2) + '\n')
  }, 'HOOKS_WINDOWS_COMMAND')

  expectFailure('native Windows hook encoded payload drifts', (target) => {
    const file = path.join(target, 'plugins/agent-os-work/hooks/hooks.json')
    const hooks = JSON.parse(fs.readFileSync(file, 'utf8'))
    const encoded = Buffer.from("Write-Output 'wrong runner'", 'utf16le').toString('base64')
    hooks.hooks.Stop[0].hooks[0].commandWindows =
      `powershell.exe -NoProfile -NonInteractive -EncodedCommand ${encoded}`
    fs.writeFileSync(file, JSON.stringify(hooks, null, 2) + '\n')
  }, 'HOOKS_WINDOWS_COMMAND')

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

  expectFailure('missing skill documentation', (target) => {
    fs.rmSync(path.join(target, 'docs-site/skills/check.md'))
  }, 'SKILL_DOC_MISSING')

  expectFailure('skill documentation description drift', (target) => {
    rewrite(path.join(target, 'docs-site/skills/work.md'), (text) =>
      text.replace('skill-description: Starts Agent OS Work', 'skill-description: Contains any drift'))
  }, 'SKILL_DOC_DESCRIPTION')

  expectFailure('skills overview summary drift', (target) => {
    rewrite(path.join(target, 'docs-site/skills/index.md'), (text) =>
      text.replace('Take a goal through the steps it needs and show the result', 'Evidence eventually'))
  }, 'SKILL_OVERVIEW_DRIFT')

  expectFailure('broken relative link', (target) => {
    fs.appendFileSync(path.join(target, 'README.md'), '\n[broken](missing-contract.md)\n')
  }, 'LINK_BROKEN')

  expectFailure('insufficient eval cases', (target) => {
    const file = path.join(target, 'evals/cases/manifest.json')
    const manifest = JSON.parse(fs.readFileSync(file, 'utf8'))
    manifest.skills['check'].positive = manifest.skills['check'].positive.slice(0, 1)
    fs.writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`)
  }, 'EVAL_CASE_COUNT')

  expectFailure('cross-skill eval reference', (target) => {
    const file = path.join(target, 'evals/cases/manifest.json')
    const manifest = JSON.parse(fs.readFileSync(file, 'utf8'))
    manifest.skills['check'].positive[0] = 'work.md#SW-P1'
    fs.writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`)
  }, 'EVAL_CASE_OWNER')

  expectFailure('wrong eval polarity', (target) => {
    const file = path.join(target, 'evals/cases/manifest.json')
    const manifest = JSON.parse(fs.readFileSync(file, 'utf8'))
    manifest.skills['work'].positive[0] = 'work.md#Negative 1'
    fs.writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`)
  }, 'EVAL_CASE_POLARITY')

  expectFailure('Claude cannot disable an automatic category', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-work-minimal/skills/minimal-review/SKILL.md'),
      text => text.replace('description:', 'disable-model-invocation: true\ndescription:'))
  }, 'SKILL_AUTOMATIC_GATE')

  expectFailure('Codex cannot disable an automatic category', (target) => {
    const skills = path.join(target, 'plugins/agent-os-work-minimal/skills')
    fs.cpSync(path.join(skills, 'work-minimal/agents'), path.join(skills, 'minimal-review/agents'), { recursive: true })
  }, 'SKILL_AUTOMATIC_GATE')

  expectFailure('a local skill loses explicit invocation', (target) => {
    fs.unlinkSync(path.join(target, 'plugins/agent-os-work-minimal/skills/work-minimal/agents/openai.yaml'))
  }, 'SKILL_MANUAL_GATE')

  expectFailure('a local skill shadows a released command', (target) => {
    const skills = path.join(target, 'plugins/agent-os-work-minimal/skills')
    fs.renameSync(path.join(skills, 'check-minimal'), path.join(skills, 'check'))
  }, 'SKILL_DUPLICATE')

  expectPass('private Teamwork notes stay out of repository link checks', (target) => {
    const notes = path.join(target, 'plugins/teamwork/lokalt')
    fs.mkdirSync(notes)
    fs.writeFileSync(path.join(notes, 'JAG.md'), '[private reference](missing.md)')
  })

  expectFailure('Teamwork loses its private folder exclusion', (target) => {
    fs.unlinkSync(path.join(target, 'plugins/teamwork/.gitignore'))
  }, 'TEAMWORK_PRIVATE')

  expectFailure('Teamwork loses its command', (target) => {
    fs.unlinkSync(path.join(target, 'plugins/teamwork/skills/teamwork/SKILL.md'))
  }, 'TEAMWORK_SKILLS')

  expectFailure('Teamwork is invoked implicitly', (target) => {
    fs.unlinkSync(path.join(target, 'plugins/teamwork/skills/teamwork/agents/openai.yaml'))
  }, 'SKILL_MANUAL_GATE')

  expectFailure('Teamwork enters npm', (target) => {
    rewrite(path.join(target, 'package.json'), text => {
      const pkg = JSON.parse(text)
      pkg.files.push('plugins/teamwork/')
      return JSON.stringify(pkg)
    })
  }, 'MANIFEST_NPM_PLUGINS')

  expectFailure('the development plugin enters npm', (target) => {
    rewrite(path.join(target, 'package.json'), text => {
      const pkg = JSON.parse(text)
      pkg.files.push('plugins/agent-os-work-minimal/')
      return JSON.stringify(pkg)
    })
  }, 'MANIFEST_NPM_PLUGINS')

  expectFailure('the development plugin enters the marketplace', (target) => {
    rewrite(path.join(target, '.claude-plugin/marketplace.json'), text => {
      const manifest = JSON.parse(text)
      manifest.plugins.push({ name: 'agent-os-work-minimal', source: './plugins/agent-os-work-minimal' })
      return JSON.stringify(manifest)
    })
  }, 'MARKETPLACE_CLAUDE')

  expectFailure('a retired plugin is added back', (target) => {
    fs.mkdirSync(path.join(target, 'plugins', 'retired'))
  }, 'WORK_ONLY')


  expectFailure('hardcoded skill count in docs prose', (target) => {
    fs.appendFileSync(path.join(target, 'docs-site/skills/index.md'), '\nagent-os ships sixteen skills in three buckets.\n')
  }, 'DOCS_SKILL_COUNT')

  expectFailure('leading-zero release version', (target) => {
    const currentVersion = JSON.parse(fs.readFileSync(path.join(target, 'plugins/agent-os-work/.claude-plugin/plugin.json'), 'utf8')).version
    for (const manifestPath of [
      'plugins/agent-os-work/.claude-plugin/plugin.json', 'plugins/agent-os-work/.codex-plugin/plugin.json'
    ]) {
      const file = path.join(target, manifestPath)
      const manifest = JSON.parse(fs.readFileSync(file, 'utf8'))
      manifest.version = '01.4.2'
      fs.writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`)
    }
    rewrite(path.join(target, 'docs-site/.vitepress/config.mjs'), (text) => text.replace(`text: 'v${currentVersion}'`, "text: 'v01.4.2'"))
    rewrite(path.join(target, 'docs-site/reference/plugin-manifests.md'), (text) => text.replaceAll(`"version": "${currentVersion}"`, '"version": "01.4.2"'))
  }, 'MANIFEST_VERSION')
} finally {
  for (const target of temporaryRoots) fs.rmSync(target, { recursive: true, force: true })
}

console.log('validator red-case suite passed.')
