// Darwin provides a temporary working directory for each arm of each case.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const { input, settings } = JSON.parse(fs.readFileSync(0, 'utf8'))
const sandbox = fs.mkdtempSync(path.resolve('retention-'))
process.env.HOME = process.env.USERPROFILE = sandbox
const { prompt, begin, FEATURE, repository } = await import('../../scripts/gate-fixture.mjs')
const { folder } = repository()
const cli = fileURLToPath(new URL('../../scripts/cleanup.mjs', import.meta.url))
const call = (...args) => execFileSync(process.execPath, [cli, ...args], { cwd: folder })
const dir = path.join(folder, '.agent-os', 'evidence', 'trial')
const file = name => path.join(dir, name)
const json = (where, data) => fs.writeFileSync(where, JSON.stringify(data))
fs.mkdirSync(path.join(sandbox, '.agent-os'))
json(path.join(sandbox, '.agent-os/config.json'), { retention: settings })
prompt('owner', '$work trial', folder)
begin('owner', FEATURE('trial'), folder)
const date = days => new Date(Date.now() - days * 86400000).toISOString()
const read = name => JSON.parse(fs.readFileSync(file(name), 'utf8'))
const startedAt = date(400)
json(file('run.json'), {
  ...read('run.json'), startedAt, open: input.open ?? false, paused: input.paused ?? false,
  outcome: input.outcome ?? 'VERIFIED', endedAt: input.days === null ? null : date(input.days),
})
json(file('retention.json'), { ...read('retention.json'), startedAt })
if (!input.live) fs.unlinkSync(path.join(process.env.AGENT_OS_BETA_STATE, 'owner.json'))
if (input.legacy) fs.unlinkSync(file('retention.json'))
if (input.pin) call('pin', 'trial')
if (input.delivery) call('delivery', 'trial', 'open', '123')
if (input.delivery === 'merged') call('delivery', 'trial', 'merged', '123')
if (input.foreign) fs.writeFileSync(file('personal.md'), 'personal')
fs.writeFileSync(file('summary.md'), 'Result')
fs.mkdirSync(file('video'))
fs.writeFileSync(file('video/trial.mp4'), Buffer.alloc(65536))
const snapshot = () => fs.readdirSync(dir, { recursive: true }).sort()
  .filter(name => fs.statSync(file(name)).isFile())
  .map(name => [name, fs.readFileSync(file(name), 'base64')])
const original = JSON.stringify(snapshot())
call('cleanup')
const result = !fs.existsSync(dir) ? 'deleted'
  : JSON.stringify(snapshot()) === original ? 'full'
  : read('run.json').compactedAt && !fs.existsSync(file('video/trial.mp4')) && fs.readFileSync(file('summary.md'), 'utf8').includes('Archived result') ? 'compact'
  : 'inconsistent'
console.log(JSON.stringify(result))
