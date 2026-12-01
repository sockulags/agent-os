#!/usr/bin/env node
// Records one video of a web app with a caption on the page for each step, and writes the same captions as WebVTT.
//
//   node record-video.mjs <plan.json>
//
// The plan: { "url", "viewport": { "width", "height" }, "out", "steps": [{ "caption", "action", "target", "value", "hold" }] }.
// Actions: goto, click, fill, press, wait. All steps run in one browser context, so the run is one video file.
// Writes <out>/run.webm and <out>/run.vtt. Playwright comes from the project the script runs in. This package adds no dependency.
// See skills/work/tools/drive-ui.md. A project's verify skill can copy this file or call it.
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

export const ACTIONS = ['goto', 'click', 'fill', 'press', 'wait']
export const DEFAULT_HOLD = 2500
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
    if (typeof step.caption !== 'string' || !step.caption.trim()) throw new PlanError(`${where}: "caption" must say what the viewer sees.`)
    if (!ACTIONS.includes(step.action)) throw new PlanError(`${where}: "action" must be one of ${ACTIONS.join(', ')}.`)
    const target = typeof step.target === 'string' ? step.target.trim() : ''
    if (step.action === 'goto' && !target && !plan.url) throw new PlanError(`${where}: goto needs "target" or a plan "url".`)
    if (['click', 'fill'].includes(step.action) && !target) throw new PlanError(`${where}: ${step.action} needs "target", a selector.`)
    if (['fill', 'press'].includes(step.action) && typeof step.value !== 'string') throw new PlanError(`${where}: ${step.action} needs "value".`)
    if (step.action === 'press' && !step.value) throw new PlanError(`${where}: press needs "value", the key.`)
    const hold = step.hold ?? DEFAULT_HOLD
    if (!Number.isFinite(hold) || hold < 0) throw new PlanError(`${where}: "hold" must be zero or more milliseconds.`)
    return { caption: step.caption.trim(), action: step.action, target, value: step.value ?? '', hold }
  })
  return { url: plan.url ?? '', viewport: { width: viewport.width, height: viewport.height }, out: plan.out, steps }
}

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

// Runs in the page. Shows the caption as a fixed banner at the bottom.
function showBanner([id, text]) {
  let banner = document.getElementById(id)
  if (!banner) {
    banner = document.createElement('div')
    banner.id = id
    banner.setAttribute('aria-hidden', 'true')
    Object.assign(banner.style, {
      // Kept clear of the bottom edge, where a video player draws its controls over the picture.
      position: 'fixed', left: '10%', right: '10%', bottom: '84px', zIndex: '2147483647', padding: '14px 24px', borderRadius: '10px',
      background: 'rgba(12, 14, 16, 0.9)', color: '#fff', font: '600 22px/1.35 system-ui, sans-serif', textAlign: 'center', pointerEvents: 'none',
    })
    document.documentElement.appendChild(banner)
  }
  banner.textContent = text
}

async function runStep(page, plan, step) {
  if (step.action === 'goto') await page.goto(step.target ? new URL(step.target, plan.url || undefined).href : plan.url, { waitUntil: 'load' })
  if (step.action === 'click') await page.click(step.target)
  if (step.action === 'fill') await page.fill(step.target, step.value)
  if (step.action === 'press') await (step.target ? page.press(step.target, step.value) : page.keyboard.press(step.value))
  if (step.action === 'wait') await (step.target ? page.waitForSelector(step.target, { state: 'visible' }) : page.waitForTimeout(0))
}

export async function record(plan, playwright) {
  const out = path.resolve(plan.out)
  fs.mkdirSync(out, { recursive: true })
  const browser = await playwright.chromium.launch({ slowMo: SLOW_MO })
  const marks = []
  const settle = async (page) => {
    await page.waitForLoadState('networkidle', { timeout: 60_000 }).catch(() => {})
    await page.waitForTimeout(400)
  }
  try {
    // The first load of a page is slow on a development server and shows nothing the viewer needs.
    // So the whole plan runs once with no recording. That also shows a wrong selector before any video exists.
    const warm = await browser.newContext({ viewport: plan.viewport })
    const first = await warm.newPage()
    for (const [index, step] of plan.steps.entries()) {
      try {
        await runStep(first, plan, step)
        await settle(first)
      } catch (error) {
        throw new PlanError(`step ${index + 1} ("${step.caption}") failed before the recording: ${error.message.split('\n')[0]}`)
      }
    }
    // A session the plan built, such as a login, carries over into the recording.
    const session = await warm.storageState()
    await warm.close()
    const context = await browser.newContext({ viewport: plan.viewport, storageState: session, recordVideo: { dir: out, size: plan.viewport } })
    // The video starts with the page, so cue times are measured from here.
    const page = await context.newPage()
    const origin = Date.now()
    for (const step of plan.steps) {
      await runStep(page, plan, step)
      await settle(page)
      // The caption is drawn when the view has settled, so the text and the picture change together.
      const start = Date.now() - origin
      await page.evaluate(showBanner, [BANNER_ID, step.caption])
      await page.waitForTimeout(step.hold)
      marks.push({ caption: step.caption, start, end: Date.now() - origin })
    }
    const video = page.video()
    // The video file is complete only after the context closes.
    await context.close()
    const recorded = await video.path()
    const target = path.join(out, 'run.webm')
    fs.rmSync(target, { force: true })
    fs.renameSync(recorded, target)
    fs.writeFileSync(path.join(out, 'run.vtt'), toVtt(cueTimes(marks)))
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
