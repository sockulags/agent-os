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
      filter: (source) => ![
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
    rewrite(path.join(target, 'plugins/agent-os-core/skills/scope-guard/SKILL.md'), (text) => text.replace('name: scope-guard', 'name: wrong-name'))
  }, 'SKILL_NAME')

  expectFailure('unquoted colon in description', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-core/skills/scope-guard/SKILL.md'), (text) =>
      text.replace(/^description: /m, 'description: Scope rule: '))
  }, 'SKILL_DESCRIPTION_YAML')

  expectFailure('missing Codex manual gate', (target) => {
    fs.rmSync(path.join(target, 'plugins/agent-os-dev/skills/shape-work/agents/openai.yaml'))
  }, 'SKILL_MANUAL_GATE')

  expectFailure('overridden Codex manual gate', (target) => {
    fs.appendFileSync(path.join(target, 'plugins/agent-os-dev/skills/shape-work/agents/openai.yaml'), '\nallow_implicit_invocation: true\n')
  }, 'SKILL_MANUAL_GATE')

  expectFailure('non-check-work workflow becomes automatic', (target) => {
    rewrite(path.join(target, 'docs-site/skills/shape-work.md'), (text) =>
      text.replace('**Invocation:** manual', '**Invocation:** automatic'))
  }, 'SKILL_INVOCATION_CLASS')

  expectFailure('automatic skill carries false Claude gate', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-dev/skills/check-work/SKILL.md'), (text) =>
      text.replace('name: check-work', 'name: check-work\ndisable-model-invocation: false'))
  }, 'SKILL_AUTOMATIC_GATE')

  expectFailure('automatic check-work carries Codex gate', (target) => {
    const file = path.join(target, 'plugins/agent-os-dev/skills/check-work/agents/openai.yaml')
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, 'policy:\n  allow_implicit_invocation: false\n')
  }, 'SKILL_AUTOMATIC_GATE')

  expectFailure('manifest version mismatch', (target) => {
    const file = path.join(target, 'plugins/agent-os-core/.codex-plugin/plugin.json')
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
    manifest.files = manifest.files.filter((entry) => entry !== 'plugins/')
    fs.writeFileSync(file, JSON.stringify(manifest, null, 2) + '\n')
  }, 'MANIFEST_NPM_PLUGINS')

  expectFailure('native hook adds an unsupported lifecycle event', (target) => {
    const file = path.join(target, 'plugins/agent-os-dev/hooks/hooks.json')
    const hooks = JSON.parse(fs.readFileSync(file, 'utf8'))
    hooks.hooks.PostToolUse = []
    fs.writeFileSync(file, JSON.stringify(hooks, null, 2) + '\n')
  }, 'HOOKS_EVENTS')

  expectFailure('guard hook calls the wrong runner', (target) => {
    const file = path.join(target, 'plugins/agent-os-dev/hooks/hooks.json')
    const hooks = JSON.parse(fs.readFileSync(file, 'utf8'))
    hooks.hooks.PreToolUse[0].hooks[0].command = hooks.hooks.PreToolUse[0].hooks[0].command.replace('guards.mjs', 'other.mjs')
    fs.writeFileSync(file, JSON.stringify(hooks, null, 2) + '\n')
  }, 'HOOKS_RUNNER')

  expectFailure('a core skill links into the dev package', (target) => {
    fs.appendFileSync(path.join(target, 'plugins/agent-os-core/skills/plan-work/SKILL.md'),
      '\nSee [shape-work](../../../agent-os-dev/skills/shape-work/SKILL.md).\n')
  }, 'LINK_CROSS_PACKAGE')

  expectFailure('the spec template drops its Interface section', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-core/skills/plan-work/references/spec-template.md'),
      (text) => text.replace(/## Interface\n[\s\S]*?(?=## Boundaries)/, ''))
  }, 'DESIGN_STEP_CONTRACT')

  expectFailure('design-work locks onto one tool again', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-dev/skills/design-work/SKILL.md'),
      (text) => text.replace('When the policy sets no medium, ask once', 'When the repository has no Storybook, stop'))
  }, 'DESIGN_STEP_CONTRACT')

  expectFailure('design-work allows a sketch location only one machine can open', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-dev/skills/design-work/SKILL.md'),
      (text) => text.replace('never a path that exists only on this machine', 'or any local path'))
  }, 'DESIGN_STEP_CONTRACT')

  expectFailure('finishing an intent may merge on its own', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-dev/skills/deliver-work/SKILL.md'),
      (text) => text.replace('Never merge unless the', 'Merge when the'))
  }, 'DELIVER_UNIT_CONTRACT')

  expectFailure('plan-work makes sketching a required step again', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-core/skills/plan-work/SKILL.md'),
      (text) => text.replace('never a required step', 'always the next step'))
  }, 'PLAN_WORK_CONTRACT')

  expectFailure('shape-work sketches interfaces itself again', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-dev/skills/shape-work/SKILL.md'),
      (text) => text.replace('return that interface question to `plan-work`', 'sketch the interface yourself'))
  }, 'DESIGN_STEP_CONTRACT')

  expectFailure('the Work policy copy drifts from the default policy', (target) => {
    fs.appendFileSync(path.join(target, 'plugins/agent-os-work/policy.md'), '\n- Extra rule.\n')
  }, 'WORK_POLICY_PARITY')

  expectFailure('the dev plugin policy copy drifts from the Classic policy', (target) => {
    fs.appendFileSync(path.join(target, 'plugins/agent-os-dev/skills/init-agent-os/policy.md'), '\n- Extra rule.\n')
  }, 'POLICY_COPY_PARITY')

  expectFailure('the marketplace drops the dev plugin', (target) => {
    const file = path.join(target, '.claude-plugin/marketplace.json')
    const marketplace = JSON.parse(fs.readFileSync(file, 'utf8'))
    marketplace.plugins = marketplace.plugins.filter((plugin) => plugin.name !== 'agent-os-dev')
    fs.writeFileSync(file, JSON.stringify(marketplace, null, 2) + '\n')
  }, 'MARKETPLACE_CLAUDE')

  expectFailure('native Windows hook embeds a command quote', (target) => {
    const file = path.join(target, 'plugins/agent-os-dev/hooks/hooks.json')
    const hooks = JSON.parse(fs.readFileSync(file, 'utf8'))
    hooks.hooks.Stop[0].hooks[0].commandWindows += '"'
    fs.writeFileSync(file, JSON.stringify(hooks, null, 2) + '\n')
  }, 'HOOKS_WINDOWS_COMMAND')

  expectFailure('native Windows hook command is missing', (target) => {
    const file = path.join(target, 'plugins/agent-os-dev/hooks/hooks.json')
    const hooks = JSON.parse(fs.readFileSync(file, 'utf8'))
    delete hooks.hooks.Stop[0].hooks[0].commandWindows
    fs.writeFileSync(file, JSON.stringify(hooks, null, 2) + '\n')
  }, 'HOOKS_WINDOWS_COMMAND')

  expectFailure('native Windows hook encoded payload drifts', (target) => {
    const file = path.join(target, 'plugins/agent-os-dev/hooks/hooks.json')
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
    fs.rmSync(path.join(target, 'docs-site/skills/dispatch-next.md'))
  }, 'SKILL_DOC_MISSING')

  expectFailure('skill documentation description drift', (target) => {
    rewrite(path.join(target, 'docs-site/skills/scope-guard.md'), (text) =>
      text.replace('skill-description: Scope creep in a task already in progress', 'skill-description: Contains any drift'))
  }, 'SKILL_DOC_DESCRIPTION')

  expectFailure('skills overview summary drift', (target) => {
    rewrite(path.join(target, 'docs-site/skills/index.md'), (text) =>
      text.replace('Fresh evidence before any completion claim', 'Evidence eventually'))
  }, 'SKILL_OVERVIEW_DRIFT')

  expectFailure('broken relative link', (target) => {
    fs.appendFileSync(path.join(target, 'README.md'), '\n[broken](missing-contract.md)\n')
  }, 'LINK_BROKEN')

  expectFailure('insufficient eval cases', (target) => {
    const file = path.join(target, 'evals/cases/manifest.json')
    const manifest = JSON.parse(fs.readFileSync(file, 'utf8'))
    manifest.skills['verify-before-done'].positive = manifest.skills['verify-before-done'].positive.slice(0, 1)
    fs.writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`)
  }, 'EVAL_CASE_COUNT')

  expectFailure('cross-skill eval reference', (target) => {
    const file = path.join(target, 'evals/cases/manifest.json')
    const manifest = JSON.parse(fs.readFileSync(file, 'utf8'))
    manifest.skills['init-agent-os'].positive[0] = 'shape-work.md#SW-P1'
    fs.writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`)
  }, 'EVAL_CASE_OWNER')

  expectFailure('wrong eval polarity', (target) => {
    const file = path.join(target, 'evals/cases/manifest.json')
    const manifest = JSON.parse(fs.readFileSync(file, 'utf8'))
    manifest.skills['scope-guard'].positive[0] = 'scope-guard.md#Negative 1'
    fs.writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`)
  }, 'EVAL_CASE_POLARITY')

  expectFailure('missing delivery ground truth', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-dev/skills/deliver-work/SKILL.md'), (text) =>
      text.replace('**Ground truth:**', '**Checks:**'))
  }, 'DELIVER_CONTRACT')

  expectFailure('skill too large to survive compaction', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-dev/skills/deliver-work/SKILL.md'), (text) => `${text}\n${'x'.repeat(18000)}`)
  }, 'SKILL_SIZE')

  expectFailure('missing check-work independent review contract', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-dev/skills/check-work/SKILL.md'), (text) =>
      text.replace('fresh-context, read-only reviewer', 'reviewer'))
  }, 'CHECK_WORK_CONTRACT')

  expectFailure('missing independent review default', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-dev/skills/deliver-work/SKILL.md'), (text) =>
      text.replace('Independent review is required unless', 'Independent review may be useful unless'))
  }, 'DELIVER_CONTRACT')

  expectFailure('missing pre-mutation review mechanism gate', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-dev/skills/deliver-work/SKILL.md'), (text) =>
      text.replace('A wait tool alone is not a launch mechanism.', 'Use any available review tool.'))
  }, 'DELIVER_CONTRACT')

  expectFailure('missing independent review isolation', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-dev/skills/deliver-work/SKILL.md'), (text) =>
      text.replace('the next review tool action after freezing the candidate must be',
        'the review tool action may be'))
  }, 'DELIVER_CONTRACT')

  expectFailure('missing empty-review rejection', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-dev/skills/deliver-work/SKILL.md'), (text) =>
      text.replace('Never call a wait tool with empty', 'A wait tool may use empty'))
  }, 'DELIVER_CONTRACT')

  expectFailure('missing plan handoff identity field', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-core/skills/plan-work/references/map.md'), (text) =>
      text.replace('Branch key:', 'Branch identity:'))
  }, 'PLAN_HANDOFF_CONTRACT')

  expectFailure('plan-work loses adaptive depth contract', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-core/skills/plan-work/SKILL.md'), (text) =>
      text.replace('## Choose planning depth internally', '## Choose a fixed planning ceremony'))
  }, 'PLAN_WORK_CONTRACT')

  expectFailure('scope-guard loses mandate axis', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-core/skills/scope-guard/SKILL.md'), (text) =>
      text.replace('- **Mandate, covered:**', '- **Mandate, omitted:**'))
  }, 'SCOPE_TWO_AXIS_CONTRACT')

  expectFailure('shape-work may complete without implementation issues', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-dev/skills/shape-work/SKILL.md'), (text) =>
      text.replace('Shape-work is complete only when', 'Shape-work should usually continue until'))
  }, 'SHAPE_IMPLEMENTATION_ISSUES')

  expectFailure('shape-work accepts a bare pointer as acceptance', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-dev/skills/shape-work/SKILL.md'), (text) =>
      text.replace('is not acceptance', 'is enough'))
  }, 'SHAPE_IMPLEMENTATION_ISSUES')

  expectFailure('init-agent-os repeats the interview on a return run', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-dev/skills/init-agent-os/SKILL.md'), (text) =>
      text.replace('Write only the chosen areas', 'Rewrite every area'))
  }, 'INIT_ONBOARDING_CONTRACT')

  expectFailure('shape-work no longer bounds a unit', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-dev/skills/shape-work/SKILL.md'), (text) =>
      text.replace('at most three risks', 'every risk'))
  }, 'SHAPE_IMPLEMENTATION_ISSUES')

  expectFailure('implementation issue identity missing', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-dev/skills/shape-work/references/implementation-issues.md'), (text) =>
      text.replace('Identity is `(origin, unit key)`', 'Use a descriptive issue title'))
  }, 'IMPLEMENTATION_ISSUE_CONTRACT')

  expectFailure('multiple issues imply batch execution', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-dev/skills/shape-work/references/implementation-issues.md'), (text) =>
      text.replace('the existence of several issues never invokes or recommends batch-work by itself',
        'several issues should be routed to batch-work'))
  }, 'IMPLEMENTATION_ISSUE_CONTRACT')

  expectFailure('deliver-work accepts an undecomposed target', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-dev/skills/deliver-work/SKILL.md'), (text) =>
      text.replace('## Confirm one delivery unit', '## Confirm the broad request'))
  }, 'DELIVER_UNIT_CONTRACT')

  expectFailure('dispatch-next infers batch from issue count', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-dev/skills/dispatch-next/SKILL.md'), (text) =>
      text.replace('issue count alone', 'multiple issues'))
  }, 'DISPATCH_ROUTE_CONTRACT')

  expectFailure('missing batch manifest hash', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-dev/skills/batch-work/references/manifest.md'), (text) =>
      text.replace('manifest_hash: ""', 'definition_digest: ""'))
  }, 'BATCH_MANIFEST_CONTRACT')

  expectFailure('missing batch worker delivery boundary', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-dev/skills/deliver-work/SKILL.md'), (text) =>
      text.replace(/The coordinator owns integration, aggregate review, and aggregate\r?\nverification\./,
        'Return to the coordinator.'))
  }, 'BATCH_DELIVERY_BOUNDARY')

  expectFailure('missing aggregate review gate', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-dev/skills/batch-work/SKILL.md'), (text) =>
      text.replace('Treat the integrated batch as material.', 'Inspect the integrated batch.'))
  }, 'BATCH_REVIEW_GATE')

  expectFailure('missing batch runtime block', (target) => {
    rewrite(path.join(target, 'plugins/agent-os-dev/skills/batch-work/references/manifest.md'), (text) =>
      text.replace('```json batch-runtime', '```json runtime-state'))
  }, 'BATCH_MANIFEST_CONTRACT')

  expectFailure('missing deterministic batch hash script', (target) => {
    fs.rmSync(path.join(target, 'plugins/agent-os-dev/skills/batch-work/scripts/manifest-hash.mjs'))
  }, 'BATCH_HASH_SCRIPT')

  expectFailure('hardcoded skill count in docs prose', (target) => {
    fs.appendFileSync(path.join(target, 'docs-site/skills/index.md'), '\nagent-os ships sixteen skills in three buckets.\n')
  }, 'DOCS_SKILL_COUNT')

  expectFailure('leading-zero release version', (target) => {
    const currentVersion = JSON.parse(fs.readFileSync(path.join(target, 'plugins/agent-os-core/.claude-plugin/plugin.json'), 'utf8')).version
    for (const manifestPath of [
      'plugins/agent-os-core/.claude-plugin/plugin.json', 'plugins/agent-os-core/.codex-plugin/plugin.json',
      'plugins/agent-os-dev/.claude-plugin/plugin.json', 'plugins/agent-os-dev/.codex-plugin/plugin.json'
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
