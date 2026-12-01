#!/usr/bin/env node
// Records one video of a web app with a caption on the page for each step, and writes the same captions as WebVTT.
//
//   node record-video.mjs <plan.json>
//
// The plan: { "url", "viewport": { "width", "height" }, "out", "steps": [{ "caption", "expect", "action", "target", "value", "hold", "dry" }] }.
// A caption is one text, cut into film subtitles, or a list of subtitle lines. Each line stays for its reading time.
// "expect" is a text the view must show. The run stops before any video exists when the view does not show it.
// "dry": false keeps a step out of the run that happens before the recording. Use it for a step that writes.
// Actions: goto, click, fill, press, wait. All steps run in one browser context, so the run is one video file.
// The folder for the video must be one git ignores. A folder under .agent-os/evidence/ is made to ignore itself.
// Writes <out>/run.webm and <out>/run.vtt. Playwright comes from the project the script runs in. This package adds no dependency.
// See skills/work/tools/drive-ui.md. scripts/verify-app.mjs starts the app, logs in, and records with this file.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

export const ACTIONS = ['goto', 'click', 'fill', 'press', 'wait']
// Extra time the last subtitle line of a step stays, after its reading time.
export const DEFAULT_HOLD = 800
// A subtitle is two lines of about this many characters at most, as on film.
export const LINE_LENGTH = 42
const SUBTITLE_LENGTH = LINE_LENGTH * 2
// A person reads about this many characters a second.
const READING_SPEED = 15
export const DEFAULT_VIEWPORT = { width: 1280, height: 720 }
// Playwright waits this long between its own actions, so a viewer can follow each one.
export const SLOW_MO = 400
const BANNER_ID = 'agent-os-caption'

export class PlanError extends Error {}

// Returns the plan with defaults filled in, or throws a PlanError that names the step.
export function validatePlan(plan) {
  if (!plan || typeof plan !== 'object' || Array.isArray(plan)) throw new PlanError('the plan is not an object.')
  if (typeof plan.out !== 'string' || !plan.out.trim()) throw new PlanError('"out" must name the folder for run.webm and run.vtt.')
  if (plan.url !== undefined && (typeof plan.url !== 'string' || !plan.url.trim())) throw new PlanError('"url" must be a string.')
  const viewport = plan.viewport ?? DEFAULT_VIEWPORT
  for (const side of ['width', 'height']) {
    if (!Number.isInteger(viewport[side]) || viewport[side] <= 0) throw new PlanError(`"viewport.${side}" must be a positive whole number.`)
  }
  if (!Array.isArray(plan.steps) || plan.steps.length === 0) throw new PlanError('"steps" needs at least one step.')
  const steps = plan.steps.map((step, index) => {
    const where = `step ${index + 1}`
    if (!step || typeof step !== 'object') throw new PlanError(`${where}: not an object.`)
    const given = Array.isArray(step.caption) ? step.caption : [step.caption]
    if (!given.length || given.some((line) => typeof line !== 'string' || !line.trim())) throw new PlanError(`${where}: "caption" must say what the viewer sees, as one text or a list of subtitle lines.`)
    if (step.expect !== undefined && (typeof step.expect !== 'string' || !step.expect.trim())) throw new PlanError(`${where}: "expect" must be a text the view shows.`)
    if (!ACTIONS.includes(step.action)) throw new PlanError(`${where}: "action" must be one of ${ACTIONS.join(', ')}.`)
    const target = typeof step.target === 'string' ? step.target.trim() : ''
    if (step.action === 'goto' && !target && !plan.url) throw new PlanError(`${where}: goto needs "target" or a plan "url".`)
    if (['click', 'fill'].includes(step.action) && !target) throw new PlanError(`${where}: ${step.action} needs "target", a selector.`)
    if (['fill', 'press'].includes(step.action) && typeof step.value !== 'string') throw new PlanError(`${where}: ${step.action} needs "value".`)
    if (step.action === 'press' && !step.value) throw new PlanError(`${where}: press needs "value", the key.`)
    const hold = step.hold ?? DEFAULT_HOLD
    if (!Number.isFinite(hold) || hold < 0) throw new PlanError(`${where}: "hold" must be zero or more milliseconds.`)
    const lines = Array.isArray(step.caption) ? given.map((line) => line.trim()) : subtitleLines(step.caption)
    return { caption: lines.join(' '), lines, expect: step.expect?.trim() ?? '', action: step.action, target, value: step.value ?? '', hold, dry: step.dry !== false }
  })
  return { url: plan.url ?? '', viewport: { width: viewport.width, height: viewport.height }, out: plan.out, steps }
}

// Cuts a text into subtitles of two short lines at most. It breaks at a sentence end first, and cuts a long sentence into even parts at a comma or a space.
export function subtitleLines(text) {
  const lines = []
  // A full stop does not always end a sentence: "t.ex. ett", "kl. 10", "steg 1. är". A new sentence starts with a capital letter,
  // so a piece that starts with a small letter or a digit goes with the piece before it.
  const sentences = []
  for (const piece of text.trim().split(/(?<=[.!?:])\s+/).filter(Boolean)) {
    if (sentences.length && /^[\p{Ll}\d]/u.test(piece)) sentences[sentences.length - 1] += ` ${piece}`
    else sentences.push(piece)
  }
  for (const sentence of sentences) {
    let rest = sentence
    // A long sentence is cut into parts of even length, so no subtitle ends on a stray word.
    // The cut goes to the comma or the space nearest to the even point.
    while (rest.length > SUBTITLE_LENGTH) {
      const parts = Math.ceil(rest.length / SUBTITLE_LENGTH)
      const even = Math.round(rest.length / parts)
      const near = (mark) => {
        const before = rest.lastIndexOf(mark, even)
        const after = rest.indexOf(mark, even)
        const options = [before, after].filter((at) => at > 0 && at < SUBTITLE_LENGTH)
        return options.sort((x, y) => Math.abs(x - even) - Math.abs(y - even))[0] ?? -1
      }
      const comma = near(', ')
      const cut = comma > 0 && Math.abs(comma - even) <= 15 ? comma + 1 : near(' ')
      if (cut <= 0) break
      lines.push(rest.slice(0, cut).trim())
      rest = rest.slice(cut).trim()
    }
    if (rest) lines.push(rest)
  }
  return lines
}

// How long a subtitle stays, from its length. Never so short that it flashes, never so long that the film stalls.
export const readingTime = (text) => Math.min(7000, Math.max(1600, Math.round((text.length / READING_SPEED) * 1000)))

// Turns step times, measured in milliseconds from the start of the video, into cues. Each cue lasts at least 1 ms.
export function cueTimes(marks) {
  return marks.map(({ caption, start, end }) => {
    const from = Math.max(0, Math.round(start))
    return { caption, start: from, end: Math.max(from + 1, Math.round(end)) }
  })
}

export function vttTimestamp(ms) {
  const total = Math.max(0, Math.round(ms))
  const pad = (value, size = 2) => String(value).padStart(size, '0')
  const hours = Math.floor(total / 3600000)
  const minutes = Math.floor((total % 3600000) / 60000)
  const seconds = Math.floor((total % 60000) / 1000)
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}.${pad(total % 1000, 3)}`
}

// A caption may not hold "-->" or a blank line, since either ends a cue in WebVTT.
const cueText = (caption) =>
  caption
    .replaceAll('-->', '->')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n')

export function toVtt(cues) {
  const blocks = cues.map((cue, index) => `${index + 1}\n${vttTimestamp(cue.start)} --> ${vttTimestamp(cue.end)}\n${cueText(cue.caption)}`)
  return `WEBVTT\n\n${blocks.join('\n\n')}\n`
}

// Resolves Playwright from the project in the current directory. Returns null when it has none.
export function loadPlaywright(cwd = process.cwd()) {
  const require = createRequire(path.join(cwd, 'package.json'))
  for (const name of ['playwright', '@playwright/test']) {
    try {
      const module = require(name)
      if (module?.chromium) return module
    } catch {}
  }
  return null
}

// Runs in the page. Shows one subtitle the way a film does: white text on a dark strip that hugs the words,
// centred near the bottom, and kept clear of the edge where a video player draws its controls.
function showBanner([id, text, width]) {
  let holder = document.getElementById(id)
  if (!holder) {
    holder = document.createElement('div')
    holder.id = id
    holder.setAttribute('aria-hidden', 'true')
    Object.assign(holder.style, { position: 'fixed', left: '0', right: '0', bottom: '84px', zIndex: '2147483647', textAlign: 'center', pointerEvents: 'none' })
    const frame = document.createElement('div')
    Object.assign(frame.style, { display: 'inline-block', maxWidth: width + 6 + 'ch', textWrap: 'balance', font: '500 24px/1.6 system-ui, sans-serif' })
    const words = document.createElement('span')
    Object.assign(words.style, { padding: '3px 12px', background: 'rgba(0, 0, 0, 0.78)', color: '#fff', boxDecorationBreak: 'clone', webkitBoxDecorationBreak: 'clone' })
    frame.appendChild(words)
    holder.appendChild(frame)
    document.documentElement.appendChild(holder)
  }
  holder.querySelector('span').textContent = text
  // An empty text hides the subtitle.
  holder.style.display = text ? 'block' : 'none'
  return Boolean(text)
}

async function runStep(page, plan, step) {
  if (step.action === 'goto') await page.goto(step.target ? new URL(step.target, plan.url || undefined).href : plan.url, { waitUntil: 'load' })
  // The first match is used, so a selector that fits several elements acts on the one a reader meets first.
  if (step.action === 'click') await page.locator(step.target).first().click()
  if (step.action === 'fill') await page.locator(step.target).first().fill(step.value)
  if (step.action === 'press') await (step.target ? page.locator(step.target).first().press(step.value) : page.keyboard.press(step.value))
  if (step.action === 'wait') await (step.target ? page.waitForSelector(step.target, { state: 'visible' }) : page.waitForTimeout(0))
}

// A caption is written before anyone has seen the view. This holds the step to a text the view must show.
async function shows(page, step) {
  if (!step.expect) return
  await page.getByText(step.expect).filter({ visible: true }).first().waitFor({ state: 'visible', timeout: 15_000 }).catch(() => {
    throw new Error('the view does not show "' + step.expect + '", so the caption would sit on the wrong view')
  })
}

// A video can show names and addresses of test users, so it must never reach a commit.
// Throws a PlanError when the folder sits in a git repository that does not ignore it.
export function keepOutOfGit(out, root = process.cwd()) {
  const evidence = path.join(root, '.agent-os', 'evidence')
  if ((out === evidence || out.startsWith(evidence + path.sep)) && !fs.existsSync(path.join(evidence, '.gitignore'))) {
    fs.mkdirSync(evidence, { recursive: true })
    fs.writeFileSync(path.join(evidence, '.gitignore'), '*\n')
  }
  // The folder may not exist yet, and may sit in another checkout. Git is asked from the nearest folder that exists.
  let near = out
  while (!fs.existsSync(near) && path.dirname(near) !== near) near = path.dirname(near)
  try {
    execFileSync('git', ['-C', near, 'rev-parse', '--show-toplevel'], { stdio: 'ignore' })
  } catch {
    return
  }
  try {
    execFileSync('git', ['-C', near, 'check-ignore', '-q', path.join(out, 'run.webm')], { stdio: 'ignore' })
  } catch {
    throw new PlanError(`"${out}" is in a git repository that does not ignore it, so the video could be committed. Use a folder under .agent-os/evidence/, which ignores itself.`)
  }
}

// Runs in the page before its own scripts. Hides what the selector matches, such as a development server's badge.
function hideMatches(selector) {
  const hide = () => {
    // This runs before the page has a root element. The rule is added when the page has been read.
    if (!document.documentElement || document.getElementById('agent-os-hide')) return
    const style = document.createElement('style')
    style.id = 'agent-os-hide'
    style.textContent = selector + ' { display: none !important }'
    document.documentElement.appendChild(style)
  }
  document.addEventListener('DOMContentLoaded', hide)
  hide()
}

// options.login({ page, context, plan }) logs in on the page of the run that is not recorded, and may return { caption } for the first view.
// options.context is added to every browser context. options.hide is a selector the video never shows. options.root is the project folder.
export async function record(plan, playwright, options = {}) {
  const out = path.resolve(plan.out)
  keepOutOfGit(out, options.root)
  fs.mkdirSync(out, { recursive: true })
  const failed = path.join(out, 'failed.png')
  // What an earlier run left must not be taken for the result of this one.
  for (const name of ['failed.png', 'run.webm', 'run.vtt']) fs.rmSync(path.join(out, name), { force: true })
  const reason = (error) => error.message.split('\n')[0].replace(/\.+$/, '')
  const browser = await playwright.chromium.launch({ slowMo: SLOW_MO })
  const marks = []
  const settle = async (page) => {
    await page.waitForLoadState('networkidle', { timeout: 60_000 }).catch(() => {})
    await page.waitForTimeout(400)
  }
  try {
    // The first load of a page is slow on a development server and shows nothing the viewer needs.
    // So the whole plan runs once with no recording. That also shows a wrong selector before any video exists.
    const warm = await browser.newContext({ viewport: plan.viewport, ...options.context })
    const first = await warm.newPage()
    let opening = null
    if (options.login) {
      try {
        opening = await options.login({ page: first, context: warm, plan })
        await settle(first)
      } catch (error) {
        await first.screenshot({ path: failed }).catch(() => {})
        throw new PlanError(`the login failed before the recording: ${reason(error)}. ${failed} shows the page.`)
      }
    }
    // The view the login ends on is where the recording starts.
    const home = options.login ? first.url() : ''
    for (const [index, step] of plan.steps.entries()) {
      // A step marked "dry": false is left out here, since this run would carry its write out a first time.
      if (!step.dry) continue
      try {
        await runStep(first, plan, step)
        await settle(first)
        await shows(first, step)
      } catch (error) {
        await first.screenshot({ path: failed }).catch(() => {})
        throw new PlanError(`step ${index + 1} ("${step.caption}") failed before the recording: ${reason(error)}. ${failed} shows the page.`)
      }
    }
    // A session the plan built, such as a login, carries over into the recording.
    const session = await warm.storageState()
    await warm.close()
    const context = await browser.newContext({ viewport: plan.viewport, ...options.context, storageState: session, recordVideo: { dir: out, size: plan.viewport } })
    if (options.hide) await context.addInitScript(hideMatches, options.hide)
    // The video starts with the page, so cue times are measured from here.
    const page = await context.newPage()
    const origin = Date.now()
    // A subtitle is drawn when the view has settled, so the text and the picture change together.
    // It is taken away before the next step acts, so it never sits over the next view.
    const say = async (lines, hold) => {
      for (const [index, line] of lines.entries()) {
        const start = Date.now() - origin
        const shown = await page.evaluate(showBanner, [BANNER_ID, line, LINE_LENGTH]).catch(() => false)
        await page.waitForTimeout(readingTime(line) + (index === lines.length - 1 ? hold : 0))
        // The text track names only what the video shows.
        if (shown) marks.push({ caption: line, start, end: Date.now() - origin })
      }
      await page.evaluate(showBanner, [BANNER_ID, '', LINE_LENGTH]).catch(() => {})
    }
    let problem = null
    let at = 0
    try {
      if (home) {
        await page.goto(home)
        await settle(page)
        if (opening?.caption) await say(subtitleLines(opening.caption), DEFAULT_HOLD)
      }
      for (const [index, step] of plan.steps.entries()) {
        at = index + 1
        await runStep(page, plan, step)
        await settle(page)
        await shows(page, step)
        await say(step.lines, step.hold)
      }
    } catch (error) {
      // A step that only runs in the recording can still fail here. The video up to that point is kept.
      problem = error
      await page.screenshot({ path: failed }).catch(() => {})
    }
    const video = page.video()
    // The video file is complete only after the context closes.
    await context.close()
    const recorded = await video.path()
    const target = path.join(out, 'run.webm')
    fs.rmSync(target, { force: true })
    fs.renameSync(recorded, target)
    fs.writeFileSync(path.join(out, 'run.vtt'), toVtt(cueTimes(marks)))
    if (problem) throw new PlanError(`the recording stopped ${at ? `at step ${at}` : 'at the first view'}: ${reason(problem)}. The video up to that point is ${target}, and ${failed} shows the page.`)
    return { video: target, captions: path.join(out, 'run.vtt'), cues: marks.length }
  } finally {
    await browser.close()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [planArg] = process.argv.slice(2)
  if (!planArg) {
    console.error('usage: node record-video.mjs <plan.json>')
    process.exit(2)
  }
  let plan
  try {
    plan = validatePlan(JSON.parse(fs.readFileSync(path.resolve(planArg), 'utf8')))
  } catch (error) {
    console.error(`record-video: ${error instanceof PlanError ? error.message : `cannot read the plan: ${error.message}`}`)
    process.exit(1)
  }
  const playwright = loadPlaywright()
  if (!playwright) {
    console.error('record-video: Playwright is not installed in this project. Install it here with "npm install -D playwright" and run "npx playwright install chromium".')
    process.exit(1)
  }
  try {
    const result = await record(plan, playwright)
    console.log(`${result.cues} caption(s). Video: ${result.video}`)
    console.log(`Captions: ${result.captions}`)
  } catch (error) {
    if (!(error instanceof PlanError)) throw error
    console.error(`record-video: ${error.message}`)
    process.exitCode = 1
  }
}
