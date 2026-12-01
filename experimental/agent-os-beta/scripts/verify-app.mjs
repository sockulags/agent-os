#!/usr/bin/env node
// Starts a project's app for verification, logs in, records one video with captions, and stops the app.
// The project says what is its own in .agent-os/verify/app.json. The rest is the same for every project.
// Run from the project folder, with Playwright installed there.
//
//   node <plugin>/scripts/verify-app.mjs start
//   node <plugin>/scripts/verify-app.mjs doctor
//   node <plugin>/scripts/verify-app.mjs record <plan.json>
//   node <plugin>/scripts/verify-app.mjs stop
//
// Add --settings <folder> to any command when the settings sit in another checkout than the one the app runs in,
// such as a worktree with no environment file of its own. The app, its state, and the video stay in the folder the
// command is run in. The settings and the login module come from <folder>.
//
// .agent-os/verify/app.json:
//   "start"    the command that starts the app, as one line. Required.
//   "url"      where the app answers. Required. Its port must be free when "start" runs.
//   "ready"    a path that answers when the app is usable. Default "/".
//   "timeout"  seconds to wait for "ready". Default 240.
//   "needs"    other services a run needs: [{ "name", "url" }]. "doctor" asks each one.
//   "login"    a module beside app.json whose default export logs in. Leave it out for an app with no login.
//   "hide"     a selector the video never shows, such as a development server's badge.
//   "context"  options for the browser, such as { "locale": "sv-SE", "ignoreHTTPSErrors": true }.
//
// The login module: export default async function ({ page, context, plan, config, fail }).
// It logs in on the page it is given and may return { caption }, a text shown over the first view.
// "plan" is the plan file as written, so the module reads its own fields from it, such as a test user.
// It runs once, in the run that is not recorded. The recording starts already logged in.
//
// The plan is the plan of scripts/record-video.mjs. A goto target is a path under "url".
import { execFileSync, spawn } from 'node:child_process'
import fs from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { PlanError, loadPlaywright, record, validatePlan } from './record-video.mjs'

export class Stop extends Error {}
// The folder named with --settings, or '' for the project's own.
let SETTINGS = ''
const fail = (message) => {
  throw new Stop(message)
}

const folder = (root, settings) => (settings ? path.resolve(settings) : path.join(root, '.agent-os', 'verify'))
// The state sits in the evidence folder, which ignores itself in git.
const stateDir = (root) => path.join(root, '.agent-os', 'evidence', '.verify')
const stateFile = (root) => path.join(stateDir(root), 'app.json')
const logFile = (root) => path.join(stateDir(root), 'app.log')

// Returns the project's settings with defaults filled in, or throws a Stop that names the field.
export function readConfig(root = process.cwd(), settings = '') {
  const file = path.join(folder(root, settings), 'app.json')
  if (!fs.existsSync(file)) fail(`${file} does not exist. It names the start command and the address of this project's app.`)
  let given
  try {
    given = JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch (error) {
    fail(`${file} is not JSON: ${error.message}`)
  }
  if (typeof given.start !== 'string' || !given.start.trim()) fail('app.json needs "start", the command that starts the app.')
  let url
  try {
    url = new URL(given.url)
  } catch {
    fail('app.json needs "url", such as "http://localhost:3000".')
  }
  if (!['http:', 'https:'].includes(url.protocol)) fail('"url" must start with http or https.')
  const ready = given.ready ?? '/'
  if (typeof ready !== 'string' || !ready.startsWith('/')) fail('"ready" must be a path that starts with "/".')
  const timeout = given.timeout ?? 240
  if (!Number.isFinite(timeout) || timeout <= 0) fail('"timeout" must be a number of seconds.')
  const needs = given.needs ?? []
  if (!Array.isArray(needs) || needs.some((item) => typeof item?.name !== 'string' || typeof item?.url !== 'string')) fail('"needs" must be a list of { "name", "url" }.')
  if (given.login !== undefined && (typeof given.login !== 'string' || !given.login.trim())) fail('"login" must name a module beside app.json.')
  const login = given.login ? path.resolve(folder(root, settings), given.login) : null
  if (login && !fs.existsSync(login)) fail(`the login module ${login} does not exist.`)
  if (given.hide !== undefined && typeof given.hide !== 'string') fail('"hide" must be a selector.')
  const origin = url.origin
  return { start: given.start.trim(), url: origin, host: url.hostname.replace(/^\[|\]$/g, ''), port: Number(url.port || (url.protocol === 'https:' ? 443 : 80)), ready: origin + ready, timeout, needs, login, hide: given.hide ?? '', context: given.context ?? {} }
}

async function answers(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(30_000), redirect: 'manual' })
    return response.status < 500
  } catch {
    return false
  }
}

// True when something listens on the port, whatever it answers. A slow or failing server still holds the port.
// A server can listen on one loopback address only, so both are asked, and the address's own host as well.
export async function listening(port, host = 'localhost') {
  const asked = [...new Set([host, '127.0.0.1', '::1'])].map(
    (name) =>
      new Promise((resolve) => {
        const socket = net.connect({ port, host: name })
        const done = (value) => {
          socket.destroy()
          resolve(value)
        }
        socket.setTimeout(3000, () => done(false))
        socket.once('connect', () => done(true))
        socket.once('error', () => done(false))
      }),
  )
  return (await Promise.all(asked)).includes(true)
}

// When a process was started, as the system tells it, or '' when it is gone or cannot be read.
// A shell can replace itself with the command it runs. The id and the start time stay the same, and the command line does not.
export function bornAt(pid) {
  try {
    if (process.platform === 'win32') {
      return execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `(Get-CimInstance Win32_Process -Filter "ProcessId=${Number(pid)}").CreationDate.ToFileTimeUtc()`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    }
    return execFileSync('ps', ['-p', String(Number(pid)), '-o', 'lstart='], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    return ''
  }
}

// Ends a process and everything it started.
function endTree(pid) {
  if (process.platform === 'win32') execFileSync('taskkill', ['/pid', String(pid), '/t', '/f'], { stdio: 'ignore' })
  else process.kill(-pid)
}

// True while a process with this id exists.
export function alive(pid) {
  try {
    process.kill(Number(pid), 0)
    return true
  } catch (error) {
    return error.code === 'EPERM'
  }
}

// A process id can be given to another process after a crash or a reboot. The start time of the shell
// is read when it starts and kept. The id is ours only while it still has that start time.
export const sameProcess = (now, kept) => Boolean(kept) && now === kept

function readState(root) {
  if (!fs.existsSync(stateFile(root))) return null
  try {
    return JSON.parse(fs.readFileSync(stateFile(root), 'utf8'))
  } catch {
    fail(`${stateFile(root)} cannot be read. Check by hand that the app is gone, then delete the file.`)
  }
}

function keepStateOutOfGit(root) {
  const evidence = path.dirname(stateDir(root))
  fs.mkdirSync(stateDir(root), { recursive: true })
  if (!fs.existsSync(path.join(evidence, '.gitignore'))) fs.writeFileSync(path.join(evidence, '.gitignore'), '*\n')
}

async function start(root) {
  const config = readConfig(root, SETTINGS)
  // A second start would write over the only handle on the first app and leave it running with no owner.
  const before = readState(root)
  if (before && alive(before.pid)) fail(`the app this script started ${before.startedAt} still runs as process ${before.pid}. Run "stop" first.`)
  if (await listening(config.port, config.host)) fail(`port ${config.port} is taken. Run "stop" if this run started the app. This script never takes over an app someone else runs.`)
  keepStateOutOfGit(root)
  const log = fs.openSync(logFile(root), 'w')
  // One command string through a shell, because a package manager is a .cmd shim on Windows.
  const child = spawn(config.start, { cwd: root, detached: true, shell: true, stdio: ['ignore', log, log], windowsHide: true })
  child.unref()
  const born = bornAt(child.pid)
  if (!born) {
    // A command that ends at once is gone before its start time can be asked for.
    if (!alive(child.pid)) fail(`the start command ended before the app answered. Read ${logFile(root)}.`)
    // With no start time, "stop" could never tell this process from another one. It is certainly ours now, so it is ended here.
    try {
      endTree(child.pid)
    } catch {}
    fail(`the start time of process ${child.pid} could not be read, so the app was ended again. Read ${logFile(root)}.`)
  }
  fs.writeFileSync(stateFile(root), JSON.stringify({ pid: child.pid, born, start: config.start, url: config.url, host: config.host, port: config.port, startedAt: new Date().toISOString() }))
  const deadline = Date.now() + config.timeout * 1000
  while (Date.now() < deadline) {
    if (await answers(config.ready)) {
      console.log(`The app is usable at ${config.url}. pid ${child.pid}.`)
      return
    }
    if (!alive(child.pid)) fail(`the start command ended before the app answered. Read ${logFile(root)}.`)
    await new Promise((resolve) => setTimeout(resolve, 2000))
  }
  fail(`The app did not answer at ${config.ready} within ${config.timeout} s. Read ${logFile(root)}. Run "stop" to end what was started.`)
}

// The app this script started, checked to be the one that still runs. Throws a Stop otherwise.
function running(root) {
  const state = readState(root)
  if (!state) fail('no app started by this script. Run "start" first. It never drives an app someone else runs.')
  if (!alive(state.pid)) fail(`the app this script started ${state.startedAt} is no longer running. Run "stop", then "start".`)
  return state
}

async function doctor(root) {
  const config = readConfig(root, SETTINGS)
  const state = running(root)
  if (!(await answers(config.ready))) fail(`nothing usable at ${config.ready}. Read ${logFile(root)}.`)
  for (const need of config.needs) {
    if (!(await answers(need.url))) fail(`${need.name} does not answer at ${need.url}.`)
  }
  let head = 'no git checkout'
  try {
    head = `checkout at ${execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()}`
  } catch {}
  console.log(`ok: ${config.url}${config.needs.map((need) => ` and ${need.name}`).join('')} answer. App started ${state.startedAt}, ${head}.`)
}

async function stop(root) {
  const state = readState(root)
  if (!state) fail('no app started by this script.')
  // The state file is the only handle on the app, so it is removed only when the app is known to be gone or was ended.
  if (!alive(state.pid)) {
    // The shell can end while the app it started lives on.
    if (state.port && (await listening(state.port, state.host))) {
      fail(`the shell this script started is gone, and something still listens on port ${state.port}. Nothing was ended. End that process by hand, then delete ${stateFile(root)}.`)
    }
    fs.rmSync(stateFile(root), { force: true })
    console.log(`the app that was started ${state.startedAt} is no longer running. Nothing was ended.`)
    return
  }
  if (!sameProcess(bornAt(state.pid), state.born)) {
    fail(`process ${state.pid} exists, and it is not the one this script started, or its start time cannot be read. Nothing was ended. When the app is gone, delete ${stateFile(root)}.`)
  }
  // The shell owns the app's process, so the whole tree is ended.
  try {
    endTree(state.pid)
  } catch (error) {
    fail(`could not end process ${state.pid}: ${error.message.split('\n')[0]}`)
  }
  fs.rmSync(stateFile(root), { force: true })
  console.log(`stopped the app that was started ${state.startedAt}. Captures are untouched.`)
}

async function recordPlan(root, file) {
  if (!file || !fs.existsSync(file)) fail('usage: record <plan.json>')
  const config = readConfig(root, SETTINGS)
  running(root)
  if (!(await answers(config.ready))) fail(`nothing usable at ${config.ready}. Read ${logFile(root)}.`)
  let written
  try {
    written = JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch (error) {
    fail(`${file} is not JSON: ${error.message}`)
  }
  if (typeof written?.out !== 'string' || !written.out.trim()) fail('the plan needs "out", the folder the video goes to.')
  // A goto target is a path under the app's address, so one plan fits every port.
  const plan = validatePlan({ ...written, url: `${config.url}/`, out: path.resolve(root, written.out) })
  const playwright = loadPlaywright(root)
  if (!playwright) fail('Playwright is not installed in this project. Install it here, then run its "install chromium".')
  let login = null
  if (config.login) {
    const module = await import(pathToFileURL(config.login).href).catch((error) => fail(`the login module ${config.login} cannot be loaded: ${error.message.split('\n')[0]}`))
    if (typeof module.default !== 'function') fail(`${config.login} must export a default function that logs in.`)
    login = ({ page, context }) => module.default({ page, context, plan: written, config, fail })
  }
  const result = await record(plan, playwright, { login, hide: config.hide, context: config.context, root })
  console.log(`${result.cues} caption(s). Video: ${result.video}`)
  console.log(`Captions: ${result.captions}`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2)
  const flag = args.indexOf('--settings')
  if (flag !== -1) SETTINGS = args.splice(flag, 2)[1] ?? ''
  const [command, ...rest] = args
  const root = process.cwd()
  try {
    if (flag !== -1 && !SETTINGS) fail('--settings needs a folder.')
    if (command === 'start') await start(root)
    else if (command === 'doctor') await doctor(root)
    else if (command === 'record') await recordPlan(root, rest[0])
    else if (command === 'stop') await stop(root)
    else fail('usage: verify-app.mjs start | doctor | record <plan.json> | stop')
  } catch (error) {
    if (!(error instanceof Stop) && !(error instanceof PlanError)) throw error
    console.error(`verify-app: ${error.message}`)
    process.exitCode = 1
  }
}
