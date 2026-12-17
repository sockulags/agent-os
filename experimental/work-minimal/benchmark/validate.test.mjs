import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { collect } from './usage.mjs'

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8')

test('Work Minimal is a standalone manual command on both hosts', () => {
  const skill = read('../skills/work-minimal/SKILL.md')
  const header = skill.split('---')[1]
  assert.match(header, /^name: work-minimal$/m)
  assert.match(header, /^description: .+/m)
  assert.match(header, /^disable-model-invocation: true$/m)
  assert.equal(read('../skills/work-minimal/agents/openai.yaml').trim(), 'policy:\n  allow_implicit_invocation: false')
  assert.ok(skill.length <= 18000)
  assert.equal(read('ten.txt').trim().split('\n').length, 10)
})

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'work-minimal-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return (id, model, ...events) => {
    const file = join(dir, id + '.jsonl')
    const rows = [
      { type: 'session_meta', payload: { id } },
      { type: 'turn_context', payload: { model } },
      ...events.map(e => ({ type: 'event_msg', payload: e }))
    ]
    writeFileSync(file, rows.map(row => JSON.stringify(row)).join('\n'))
    return file
  }
}

const counter = n => ({
  type: 'token_count',
  info: { total_token_usage: {
    input_tokens: n, cached_input_tokens: 2, output_tokens: 6, reasoning_output_tokens: 3
  } }
})

test('take the final cumulative value once per session and aggregate separately by model', async t => {
  const make = fixture(t)
  const files = [make('a','lead',counter(5),counter(9)), make('b','lead',counter(6)), make('c','worker',counter(7))]
  const totals = await collect(files)
  assert.deepEqual(totals.lead, {
    threads: 2, input_tokens: 15, cached_input_tokens: 4, output_tokens: 12, reasoning_output_tokens: 6
  })
  assert.equal(totals.worker.input_tokens, 7)
  await assert.rejects(collect([files[0], files[0]]), /duplicates/)
})

test('missing, stale and inconsistent usage cannot silently turn into a zero cost', async t => {
  const make = fixture(t)
  await assert.rejects(collect([make('a','lead')]), /no usable/)
  await assert.rejects(collect([make('b','lead',counter(5),{type:'task_started'})]), /no usable/)
  await assert.rejects(collect([make('c','lead',counter(10),counter(3))]), /inconsistent/)
  await assert.rejects(collect([make('d','lead',counter(1))]), /inconsistent/)
})
