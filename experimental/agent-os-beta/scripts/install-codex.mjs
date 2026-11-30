#!/usr/bin/env node
// Installs the beta for Codex in one project, without touching the user's Codex configuration.
// It copies the entry to <project>/.agents/skills/work and adds the hook to <project>/.codex/hooks.json.
// Usage: node scripts/install-codex.mjs <project> [--remove]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const [target, flag] = process.argv.slice(2)
if (!target || !fs.existsSync(target)) {
  console.error('usage: install-codex.mjs <project> [--remove]')
  process.exit(2)
}
const project = path.resolve(target)
const skill = path.join(project, '.agents', 'skills', 'work')
const hookFile = path.join(project, '.codex', 'hooks.json')
const MARK = 'agent-os-beta'
const command = `node "${path.join(root, 'scripts', 'gate.mjs').split(path.sep).join('/')}" hook --${MARK}`

const config = fs.existsSync(hookFile) ? JSON.parse(fs.readFileSync(hookFile, 'utf8')) : {}
config.hooks ??= {}
for (const event of Object.keys(config.hooks)) {
  config.hooks[event] = config.hooks[event].filter((group) => !(group.hooks ?? []).some((hook) => String(hook.command).includes(`--${MARK}`)))
  if (!config.hooks[event].length) delete config.hooks[event]
}
fs.rmSync(skill, { recursive: true, force: true })

if (flag === '--remove') {
  if (fs.existsSync(hookFile)) fs.writeFileSync(hookFile, `${JSON.stringify(config, null, 2)}\n`)
  console.log(`removed the beta from ${project}`)
} else {
  fs.cpSync(path.join(root, 'skills', 'work'), skill, { recursive: true })
  fs.writeFileSync(path.join(skill, 'plugin-root.txt'), `${root.split(path.sep).join('/')}\n`)
  const entry = (matcher) => ({ ...(matcher ? { matcher } : {}), hooks: [{ type: 'command', command, timeout: 20 }] })
  for (const [event, matcher] of [['UserPromptSubmit', null], ['PreToolUse', null], ['Stop', null]]) {
    config.hooks[event] = [...(config.hooks[event] ?? []), entry(matcher)]
  }
  fs.mkdirSync(path.dirname(hookFile), { recursive: true })
  fs.writeFileSync(hookFile, `${JSON.stringify(config, null, 2)}\n`)
  console.log(`installed the beta for Codex in ${project}`)
  console.log('Codex skips a new hook until you trust it. Open Codex in the project, run /hooks, and trust the three agent-os-beta hooks.')
  console.log('Start a run with: $work <goal>')
}
