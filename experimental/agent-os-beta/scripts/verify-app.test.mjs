// Run: node --test experimental/agent-os-beta/scripts/verify-app.test.mjs
// No browser starts here. The last three tests start real processes: a tiny server as the app, and the script itself.
import assert from 'node:assert/strict'
import { execFile, execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { PlanError, keepOutOfGit, validatePlan } from './record-video.mjs'
import { Stop, alive, bornAt, readConfig, sameProcess } from './verify-app.mjs'

function project(config, files = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'verify-app-'))
  fs.mkdirSync(path.join(root, '.agent-os', 'verify'), { recursive: true })
  if (config !== undefined) fs.writeFileSync(path.join(root, '.agent-os', 'verify', 'app.json'), typeof config === 'string' ? config : JSON.stringify(config))
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(root, '.agent-os', 'verify', name), text)
  return root
}

test('readConfig fills the defaults', () => {
  const config = readConfig(project({ start: ' node server.mjs ', url: 'http://localhost:4311/some/path' }))
  assert.equal(config.start, 'node server.mjs')
  assert.equal(config.url, 'http://localhost:4311')
  assert.equal(config.port, 4311)
  assert.equal(config.ready, 'http://localhost:4311/')
  assert.equal(config.timeout, 240)
  assert.deepEqual(config.needs, [])
  assert.equal(config.login, null)
  assert.equal(config.hide, '')
})

test('readConfig takes the port from the scheme when the address names none', () => {
  assert.equal(readConfig(project({ start: 'x', url: 'https://app.test' })).port, 443)
  assert.equal(readConfig(project({ start: 'x', url: 'http://app.test' })).port, 80)
})

test('readConfig names the field that is wrong', () => {
  const refused = (config, pattern, files) => assert.throws(() => readConfig(project(config, files)), (error) => error instanceof Stop && pattern.test(error.message))
  refused(undefined, /does not exist/)
  refused('{ not json', /is not JSON/)
  refused({ url: 'http://localhost:3000' }, /needs "start"/)
  refused({ start: 'x' }, /needs "url"/)
  refused({ start: 'x', url: 'ftp://localhost' }, /http or https/)
  refused({ start: 'x', url: 'http://localhost:3000', ready: 'login' }, /"ready" must be a path/)
  refused({ start: 'x', url: 'http://localhost:3000', timeout: 0 }, /"timeout"/)
  refused({ start: 'x', url: 'http://localhost:3000', needs: [{ name: 'idp' }] }, /"needs"/)
  refused({ start: 'x', url: 'http://localhost:3000', login: './login.mjs' }, /login module .* does not exist/)
})

test('readConfig reads the settings and the login module from another folder when one is named', () => {
  const elsewhere = project({ start: 'x', url: 'http://localhost:3000', login: './login.mjs' }, { 'login.mjs': 'export default async () => {}' })
  const settings = path.join(elsewhere, '.agent-os', 'verify')
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'verify-bare-'))
  assert.equal(readConfig(root, settings).login, path.join(settings, 'login.mjs'))
  assert.throws(() => readConfig(root), /does not exist/)
})

test('readConfig resolves the login module beside the settings', () => {
  const root = project({ start: 'x', url: 'http://localhost:3000', ready: '/login', login: './login.mjs' }, { 'login.mjs': 'export default async () => {}' })
  const config = readConfig(root)
  assert.equal(config.login, path.join(root, '.agent-os', 'verify', 'login.mjs'))
  assert.equal(config.ready, 'http://localhost:3000/login')
})

test('a process is ours only while it has the start time that was kept', () => {
  assert.equal(sameProcess('134012345678901234', '134012345678901234'), true)
  assert.equal(sameProcess('134012345678909999', '134012345678901234'), false)
  assert.equal(sameProcess('', '134012345678901234'), false)
  assert.equal(sameProcess('', ''), false)
})

test('the start time of a process can be read and does not change', () => {
  const first = bornAt(process.pid)
  assert.notEqual(first, '')
  assert.equal(bornAt(process.pid), first)
  assert.equal(bornAt(2 ** 22 + 12345), '')
})

test('alive tells a running process from one that is gone', () => {
  assert.equal(alive(process.pid), true)
  assert.equal(alive(2 ** 22 + 12345), false)
})

test('validatePlan keeps the dry flag of each step', () => {
  const plan = validatePlan({ url: 'http://localhost:3000', out: 'x', steps: [{ caption: 'A', action: 'goto', target: '/' }, { caption: 'B', action: 'click', target: 'role=button', dry: false }] })
  assert.deepEqual(plan.steps.map((step) => step.dry), [true, false])
})

test('a folder git does not ignore is refused, and the evidence folder is made to ignore itself', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'verify-git-'))
  execFileSync('git', ['init', '-q'], { cwd: root })
  assert.throws(() => keepOutOfGit(path.join(root, 'videos'), root), (error) => error instanceof PlanError && /does not ignore it/.test(error.message))
  keepOutOfGit(path.join(root, '.agent-os', 'evidence', 'run', 'video'), root)
  assert.equal(fs.readFileSync(path.join(root, '.agent-os', 'evidence', '.gitignore'), 'utf8'), '*\n')
})

test('a folder outside every repository is accepted', () => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'verify-plain-')), 'video')
  assert.doesNotThrow(() => keepOutOfGit(out, path.dirname(out)))
})

// The tests below start real processes: a tiny server as the app, and the script itself.
const CLI = path.join(path.dirname(fileURLToPath(import.meta.url)), 'verify-app.mjs')
const SERVER = "import http from 'node:http'; http.createServer((request, response) => response.end('ok')).listen(Number(process.argv[2]), process.argv[3] ?? undefined)"

function freePort() {
  return new Promise((resolve) => {
    const probe = net.createServer().listen(0, () => {
      const { port } = probe.address()
      probe.close(() => resolve(port))
    })
  })
}

function run(root, ...args) {
  const result = spawnSync(process.execPath, [CLI, ...args], { cwd: root, encoding: 'utf8', timeout: 60_000 })
  return { code: result.status, text: result.stdout + result.stderr }
}

test('a second start is refused while the first app runs, and stop ends it', async () => {
  const port = await freePort()
  const root = project({ start: `node server.mjs ${port}`, url: `http://localhost:${port}`, timeout: 20 }, {})
  fs.writeFileSync(path.join(root, 'server.mjs'), SERVER)
  try {
    assert.match(run(root, 'record', 'plan.json').text, /usage: record/)
    assert.match(run(root, 'doctor').text, /no app started by this script/)
    assert.equal(run(root, 'start').code, 0)
    const again = run(root, 'start')
    assert.equal(again.code, 1)
    assert.match(again.text, /still runs as process/)
    assert.equal(run(root, 'doctor').code, 0)
    fs.writeFileSync(path.join(root, 'plan.json'), JSON.stringify({ steps: [{ caption: 'A', action: 'goto', target: '/' }] }))
    assert.match(run(root, 'record', 'plan.json').text, /the plan needs "out"/)
  } finally {
    const stopped = run(root, 'stop')
    assert.equal(stopped.code, 0, stopped.text)
  }
  assert.match(run(root, 'stop').text, /no app started by this script/)
})

test('start is refused when another server holds the port on either loopback address', async (t) => {
  const port = await freePort()
  const root = project({ start: `node server.mjs ${port}`, url: `http://localhost:${port}`, timeout: 20 }, {})
  for (const host of ['127.0.0.1', '::1']) {
    const other = http.createServer((request, response) => response.end('other'))
    const up = await new Promise((resolve) => other.once('error', () => resolve(false)).listen(port, host, () => resolve(true)))
    if (!up) {
      t.diagnostic(`this machine has no ${host}`)
      continue
    }
    try {
      const refused = await new Promise((resolve) => execFile(process.execPath, [CLI, 'start'], { cwd: root }, (error, stdout, stderr) => resolve(stdout + stderr)))
      assert.match(refused, /port \d+ is taken/, host)
    } finally {
      await new Promise((resolve) => other.close(resolve))
    }
  }
})

test('a start command that ends at once is reported, and stop clears what it left', async () => {
  const port = await freePort()
  const root = project({ start: 'node -e "process.exit(3)"', url: `http://localhost:${port}`, timeout: 20 }, {})
  const started = run(root, 'start')
  assert.equal(started.code, 1)
  assert.match(started.text, /ended before the app answered/)
  assert.match(run(root, "stop").text, /no longer running|no app started by this script/)
})
