// Run: node --test experimental/agent-os-beta/scripts/record-video.test.mjs
// Tests the pure parts only. No browser starts here.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { DEFAULT_HOLD, PlanError, cueTimes, loadPlaywright, toVtt, validatePlan, vttTimestamp, subtitleLines, readingTime } from './record-video.mjs'

const plan = (extra = {}) => ({
  url: 'http://localhost:3000',
  out: '.agent-os/evidence/case',
  steps: [{ caption: 'The start page opens', action: 'goto', target: '/' }],
  ...extra,
})

test('validatePlan fills the defaults', () => {
  const result = validatePlan(plan())
  assert.deepEqual(result.viewport, { width: 1280, height: 720 })
  assert.equal(result.steps[0].hold, DEFAULT_HOLD)
  assert.equal(validatePlan(plan({ steps: [{ caption: 'x', action: 'wait', hold: 0 }] })).steps[0].hold, 0)
})

test('validatePlan refuses a plan a recording cannot follow', () => {
  const step = (extra) => plan({ steps: [{ caption: 'x', action: 'click', target: '#a', ...extra }] })
  const cases = [
    [null, /not an object/],
    [plan({ out: '' }), /"out"/],
    [plan({ steps: [] }), /at least one step/],
    [plan({ viewport: { width: 0, height: 720 } }), /viewport\.width/],
    [step({ caption: ' ' }), /step 1: "caption"/],
    [step({ action: 'hover' }), /must be one of goto, click, fill, press, wait/],
    [step({ target: undefined }), /click needs "target"/],
    [step({ action: 'fill' }), /fill needs "value"/],
    [step({ action: 'press', value: '' }), /press needs "value", the key/],
    [step({ hold: -1 }), /"hold"/],
    [plan({ url: undefined, steps: [{ caption: 'x', action: 'goto' }] }), /goto needs "target" or a plan "url"/],
  ]
  for (const [input, message] of cases) assert.throws(() => validatePlan(input), (error) => error instanceof PlanError && message.test(error.message))
})

test('cue times are whole milliseconds and each cue ends after it starts', () => {
  assert.deepEqual(cueTimes([{ caption: 'a', start: -3, end: 2500.4 }, { caption: 'b', start: 2600, end: 2600 }]), [
    { caption: 'a', start: 0, end: 2500 },
    { caption: 'b', start: 2600, end: 2601 },
  ])
})

test('WebVTT has one numbered cue per step with HH:MM:SS.mmm times', () => {
  assert.equal(vttTimestamp(3723004), '01:02:03.004')
  const text = toVtt([
    { caption: 'Log in as the test persona', start: 0, end: 2500 },
    { caption: 'The list --> shows\n\n two rows', start: 2500, end: 61000 },
  ])
  assert.equal(
    text,
    'WEBVTT\n\n1\n00:00:00.000 --> 00:00:02.500\nLog in as the test persona\n\n2\n00:00:02.500 --> 00:01:01.000\nThe list -> shows\ntwo rows\n',
  )
})

test('loadPlaywright returns null in a project without Playwright', () => {
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'record-video-'))
  assert.equal(loadPlaywright(empty), null)
})

test('a caption is cut into film subtitles of even length, at a sentence end first', () => {
  assert.deepEqual(subtitleLines('The list shows three rows. A new row is added at the top.'), ['The list shows three rows.', 'A new row is added at the top.'])
  const long = subtitleLines('The overview shows how many submissions came in and how many forms are published right now.')
  assert.equal(long.length, 2)
  assert.ok(long.every((line) => line.length <= 84))
  assert.ok(Math.abs(long[0].length - long[1].length) < 30)
  assert.deepEqual(subtitleLines('Short line.'), ['Short line.'])
})

test('a subtitle stays for its reading time, within limits', () => {
  assert.equal(readingTime('Hi.'), 1600)
  assert.equal(readingTime('x'.repeat(60)), 4000)
  assert.equal(readingTime('x'.repeat(400)), 7000)
})

test('a step takes a list of subtitle lines and a text the view must show', () => {
  const plan = validatePlan({ out: 'o', url: 'http://localhost:1', steps: [{ caption: ['First line', ' Second line '], expect: ' Heading ', action: 'goto' }] })
  assert.deepEqual(plan.steps[0].lines, ['First line', 'Second line'])
  assert.equal(plan.steps[0].expect, 'Heading')
  assert.throws(() => validatePlan({ out: 'o', url: 'http://localhost:1', steps: [{ caption: 'x', expect: '', action: 'goto' }] }), /expect/)
  assert.throws(() => validatePlan({ out: 'o', url: 'http://localhost:1', steps: [{ caption: [], action: 'goto' }] }), /caption/)
})

test('a full stop after an abbreviation or a number does not end a subtitle', () => {
  assert.deepEqual(subtitleLines('Pick e.g. a form in the list. Then it is saved.'), ['Pick e.g. a form in the list.', 'Then it is saved.'])
  assert.deepEqual(subtitleLines('Step 1. is done.'), ['Step 1. is done.'])
})
